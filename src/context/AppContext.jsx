import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { db } from '../firebase';
import {
    doc, onSnapshot, setDoc, collection,
    writeBatch, getDoc, updateDoc, deleteDoc, increment
} from 'firebase/firestore';

// Data Models (JSDoc for reference)
/**
 * @typedef {Object} Transaction
 * @property {string} id
 * @property {string} userId
 * @property {string} date - ISO string
 * @property {'purchase' | 'payment'} type
 * @property {number} amount
 * @property {Array<{foodId: string, quantity: number, name: string, cost: number}>} [items] - Only for purchases
 */

const STORAGE_KEY = 'student_control_app_data';
const APP_VERSION = '1.1.0-Subcollections'; // Major version bump

const initialState = {
    users: [],
    foodItems: [],
    transactions: [],
    systemUsers: [],
    pendingPayments: [],
    currentUser: null,
    _updatedAt: Date.now(),
    _logs: []
};

// Lazy Initialization from LocalStorage (Fast UX)
const getInitialState = () => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            return { ...initialState, ...parsed };
        }
    } catch (e) {
        console.error("Failed to load local storage", e);
    }
    return initialState;
};

const AppContext = createContext(initialState);

const reducer = (state, action) => {
    switch (action.type) {
        // GRANULAR SYNC FROM FIRESTORE
        case 'SYNC_COLLECTION':
            const { key, data } = action.payload;
            return {
                ...state,
                [key]: data,
                _updatedAt: Date.now()
            };

        case 'LOAD_DATA':
            return {
                ...state,
                ...action.payload
            };

        // --- AUTH & SYSTEM USERS (UI State) ---
        case 'LOGIN':
            return { ...state, currentUser: action.payload };
        case 'LOGOUT':
            return { ...state, currentUser: null };

        // LOCAL OPTIMISTIC UPDATES (Optional, but keeping for smooth UI)
        case 'ADD_USER_LOCAL':
            return { ...state, users: [...state.users, action.payload] };
        case 'UPDATE_USER_LOCAL':
            return { ...state, users: state.users.map(u => u.id === action.payload.id ? action.payload : u) };
        case 'DELETE_USER_LOCAL':
            return { ...state, users: state.users.filter(u => u.id !== action.payload) };

        case 'ADD_TRANSACTION_LOCAL':
            // Only update transactions optimistically, let Firestore onSnapshot handle the user balance atomic updates.
            return {
                ...state,
                transactions: [action.payload, ...state.transactions]
            };

        case 'ADD_LOG':
            return { ...state, _logs: [action.payload, ...state._logs].slice(0, 10) };

        case 'HARD_RESET':
            localStorage.removeItem(STORAGE_KEY);
            window.location.reload();
            return state;

        default:
            return state;
    }
};

// STORAGE_KEY is already defined at top of file
// const STORAGE_KEY = 'student_control_app_data';

export const AppProvider = ({ children }) => {
    const [state, dispatch] = useReducer(reducer, initialState, getInitialState);
    const [saveStatus, setSaveStatus] = React.useState('saved');
    const [lastError, setLastError] = React.useState(null);

    // --- 1. MIGRATION LOGIC (Monolith to Sub-collections) ---
    useEffect(() => {
        const checkMigration = async () => {
            try {
                const schoolDocRef = doc(db, "schools", "faeats");
                const schoolSnap = await getDoc(schoolDocRef);

                if (schoolSnap.exists()) {
                    const data = schoolSnap.data();
                    if (data._migratedV1) {
                        dispatch({ type: 'ADD_LOG', payload: 'MIGRACIÓN: Ya completada en Nube' });
                        return;
                    }

                    dispatch({ type: 'ADD_LOG', payload: 'MIGRACIÓN: Iniciando...' });
                    const batch = writeBatch(db);

                    // Migrating Collections
                    const collections = ['users', 'transactions', 'foodItems', 'systemUsers'];
                    collections.forEach(collKey => {
                        const items = data[collKey] || [];
                        items.forEach(item => {
                            const itemRef = doc(collection(db, "schools", "faeats", collKey), item.id);
                            batch.set(itemRef, item);
                        });
                    });

                    // Mark as migrated
                    batch.update(schoolDocRef, { _migratedV1: true, _migrationDate: Date.now() });

                    await batch.commit();
                    dispatch({ type: 'ADD_LOG', payload: 'MIGRACIÓN: Exitosa' });
                } else {
                    dispatch({ type: 'ADD_LOG', payload: 'NUBE: Doc base no existe (Instalación nueva)' });
                }
            } catch (err) {
                console.error("Migration failed:", err);
                dispatch({ type: 'ADD_LOG', payload: `ERROR MIGRACIÓN: ${err.message}` });
                setLastError(`Migración: ${err.message}`);
            }
        };
        checkMigration();
    }, []);

    // --- 2. GRANULAR LISTENERS ---
    useEffect(() => {
        dispatch({ type: 'ADD_LOG', payload: 'SYNC: Conectando...' });
        const collections = [
            { key: 'users', path: 'users' },
            { key: 'transactions', path: 'transactions' },
            { key: 'foodItems', path: 'foodItems' },
            { key: 'systemUsers', path: 'systemUsers' },
            { key: 'pendingPayments', path: 'pendingPayments' }
        ];

        const unsubscribes = collections.map(coll => {
            return onSnapshot(collection(db, "schools", "faeats", coll.path), (snapshot) => {
                const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));

                // Sort transactions by date descending
                if (coll.key === 'transactions') {
                    data.sort((a, b) => new Date(b.date) - new Date(a.date));
                }

                dispatch({ type: 'SYNC_COLLECTION', payload: { key: coll.key, data } });
                dispatch({ type: 'ADD_LOG', payload: `SYNC: ${coll.key} (${data.length})` });
                setSaveStatus('saved');
            }, (err) => {
                console.error(`Error syncing ${coll.key}:`, err);
                dispatch({ type: 'ADD_LOG', payload: `ERROR ${coll.key}: ${err.message}` });
                setSaveStatus('error');
                setLastError(`Error en ${coll.key}: ${err.message}`);
            });
        });

        return () => unsubscribes.forEach(unsub => unsub());
    }, []);

    // --- 3. LOCAL STORAGE SYNC (Fast Reload) ---
    useEffect(() => {
        if (state === initialState) return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            users: state.users,
            foodItems: state.foodItems,
            transactions: state.transactions,
            systemUsers: state.systemUsers,
            _updatedAt: state._updatedAt
        }));
    }, [state]);

    // --- 4. CLOUD ACTIONS (Direct Firestore Writes) ---
    const cloudAction = async (taskName, promise) => {
        setSaveStatus('saving');
        dispatch({ type: 'ADD_LOG', payload: `NUBE: ${taskName}...` });
        try {
            await promise;
            dispatch({ type: 'ADD_LOG', payload: `NUBE: ${taskName} OK` });
            setSaveStatus('saved');
            return true;
        } catch (error) {
            console.error(`Action ${taskName} failed:`, error);
            dispatch({ type: 'ADD_LOG', payload: `ERROR: ${error.message.substring(0, 15)}` });
            setSaveStatus('error');
            setLastError(error.message);
            alert(`Hubo un error (${taskName}): ${error.message}`);
            return false;
        }
    };

    const addUser = (user) =>
        cloudAction('Nuevo Alumno', setDoc(doc(db, "schools", "faeats", "users", user.id), user));

    const updateUser = (user) =>
        cloudAction('Actualizar Alumno', setDoc(doc(db, "schools", "faeats", "users", user.id), user));

    const deleteUser = (userId) =>
        cloudAction('Borrar Alumno', deleteDoc(doc(db, "schools", "faeats", "users", userId)));

    const addFood = (food) =>
        cloudAction('Nuevo Platillo', setDoc(doc(db, "schools", "faeats", "foodItems", food.id), food));

    const updateFood = (food) =>
        cloudAction('Actualizar Platillo', setDoc(doc(db, "schools", "faeats", "foodItems", food.id), food));

    const deleteFood = (foodId) =>
        cloudAction('Borrar Platillo', deleteDoc(doc(db, "schools", "faeats", "foodItems", foodId)));

    const addTransaction = async (transaction) => {
        // Transactions need an atomic update to student balance
        const userRef = doc(db, "schools", "faeats", "users", transaction.userId);
        const txRef = doc(db, "schools", "faeats", "transactions", transaction.id);

        // Optimistic UI for extreme speed (Optional)
        dispatch({ type: 'ADD_TRANSACTION_LOCAL', payload: transaction });

        return cloudAction('Transacción', (async () => {
            const batch = writeBatch(db);
            
            const balanceChange = transaction.type === 'purchase' ? transaction.amount : -transaction.amount;

            batch.set(txRef, transaction);
            batch.update(userRef, { balance: increment(balanceChange) });
            await batch.commit();
        })());
    };

    const deleteTransaction = async (txId) => {
        const tx = state.transactions.find(t => t.id === txId);
        if (!tx) {
            alert("No se encontró la transacción en memoria. Recarga la página.");
            return;
        }

        return cloudAction('Borrar Tx', (async () => {
            const batch = writeBatch(db);
            const user = state.users.find(u => u.id === tx.userId);
            
            if (user) {
                const userRef = doc(db, "schools", "faeats", "users", tx.userId);
                const val = Number(tx.amount) || 0;
                const balanceChange = tx.type === 'purchase' ? -val : val;
                
                // Using update instead of set to respect firestore default rules 
                batch.update(userRef, { balance: increment(balanceChange) });
            }

            batch.delete(doc(db, "schools", "faeats", "transactions", txId));
            await batch.commit();
        })());
    };

    const addTransactionsBulk = async (transactions) => {
        if (!transactions || transactions.length === 0) return;

        // Optimistic UI for extreme speed (Optional)
        transactions.forEach(tx => dispatch({ type: 'ADD_TRANSACTION_LOCAL', payload: tx }));

        return cloudAction('Transacciones Múltiples', (async () => {
            const batch = writeBatch(db);
            // Assumes all transactions belong to the same user (for multi-day checkout)
            const userRef = doc(db, "schools", "faeats", "users", transactions[0].userId);
            
            let totalAmount = 0;
            transactions.forEach(tx => {
                const txRef = doc(db, "schools", "faeats", "transactions", tx.id);
                batch.set(txRef, tx);
                totalAmount += (tx.type === 'purchase' ? tx.amount : -tx.amount);
            });

            batch.update(userRef, { balance: increment(totalAmount) });
            await batch.commit();
        })());
    };

    const clearTransactionsAndDebts = async () => {
        return cloudAction('Limpiar Sistema', (async () => {
            let currentBatch = writeBatch(db);
            let chunks = [currentBatch];
            let operationCount = 0;

            const incrementCount = () => {
                operationCount++;
                if (operationCount >= 490) { // Keep under 500 limit
                    currentBatch = writeBatch(db);
                    chunks.push(currentBatch);
                    operationCount = 0;
                }
            };

            // 1. Delete all transactions
            for (const tx of state.transactions) {
                const txRef = doc(db, "schools", "faeats", "transactions", tx.id);
                currentBatch.delete(txRef);
                incrementCount();
            }

            // 2. Reset all user balances to 0 safely
            for (const user of state.users) {
                const userRef = doc(db, "schools", "faeats", "users", user.id);
                currentBatch.update(userRef, { balance: 0 });
                incrementCount();
            }

            // Commit all batches
            await Promise.all(chunks.map(b => b.commit()));
        })());
    };

    const addSystemUser = (user) =>
        cloudAction('Nuevo Staff', setDoc(doc(db, "schools", "faeats", "systemUsers", user.id), user));

    const updateSystemUser = (user) =>
        cloudAction('Actualizar Staff', setDoc(doc(db, "schools", "faeats", "systemUsers", user.id), user));

    const deleteSystemUser = (userId) =>
        cloudAction('Borrar Staff', deleteDoc(doc(db, "schools", "faeats", "systemUsers", userId)));

    const restoreData = async (data) => {
        return cloudAction('Restaurar Respaldo', (async () => {
            const batch = writeBatch(db);

            // Clear existing if necessary? 
            // Better: Just overwrite with what's in the backup.
            const collections = ['users', 'transactions', 'foodItems', 'systemUsers'];
            collections.forEach(collKey => {
                const items = data[collKey] || [];
                items.forEach(item => {
                    const itemRef = doc(collection(db, "schools", "faeats", collKey), item.id);
                    batch.set(itemRef, item);
                });
            });

            await batch.commit();
            // Local state will update via listeners automatically.
        })());
    };

    const addPendingPayment = (payment) =>
        cloudAction('Subir Comprobante', setDoc(doc(db, "schools", "faeats", "pendingPayments", payment.id), payment));

    const updatePendingPayment = (payment) =>
        cloudAction('Actualizar Pago', setDoc(doc(db, "schools", "faeats", "pendingPayments", payment.id), payment));

    const deletePendingPayment = (paymentId) =>
        cloudAction('Borrar Pago', deleteDoc(doc(db, "schools", "faeats", "pendingPayments", paymentId)));

    const login = (username, password) => {
        const user = state.systemUsers.find(u => u.username === username && u.password === password);
        if (user) {
            dispatch({ type: 'LOGIN', payload: user });
            return true;
        }
        return false;
    };

    const logout = () => dispatch({ type: 'LOGOUT' });

    return (
        <AppContext.Provider value={{
            state,
            saveStatus,
            lastError,
            version: APP_VERSION,
            addUser, updateUser, deleteUser,
            addFood, updateFood, deleteFood,
            addTransaction, addTransactionsBulk, deleteTransaction,
            clearTransactionsAndDebts,
            addPendingPayment, updatePendingPayment, deletePendingPayment,
            login, logout, addSystemUser, updateSystemUser, deleteSystemUser,
            restoreData,
            stats: {
                users: state.users.length,
                transactions: state.transactions.length,
                updatedAt: new Date(state._updatedAt || 0).toLocaleString(),
                logs: state._logs
            },
            hardReset: () => dispatch({ type: 'HARD_RESET' })
        }}>
            {children}
        </AppContext.Provider>
    );
};

export const useAppStore = () => useContext(AppContext);
