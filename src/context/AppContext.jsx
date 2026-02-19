import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { db } from '../firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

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

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} name
 * @property {string} type - 'student' | 'teacher'
 * @property {string} [grade] - Only for students
 * @property {string} [department] - Only for teachers
 * @property {number} balance - Positive means debt
 */

/**
 * @typedef {Object} FoodItem
 * @property {string} id
 * @property {string} name
 * @property {number} cost
 * @property {string} category
 */

/**
 * @typedef {Object} SystemUser
 * @property {string} id
 * @property {string} username
 * @property {string} password
 * @property {string} name
 * @property {'admin' | 'staff' | 'parent'} role
 */

const STORAGE_KEY = 'student_control_app_data';

const initialState = {
    users: [], // Students and Teachers (Clients)
    foodItems: [],
    transactions: [],
    systemUsers: [], // Staff who can login
    currentUser: null, // Logged in user
    _updatedAt: 0 // Timestamp for sync conflict resolution
};

// Lazy Initialization: Load from LocalStorage if available immediately
const getInitialState = () => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            return { ...initialState, ...parsed, _isRemoteUpdate: true }; // Treat as remote so we don't auto-save immediately
        }
    } catch (e) {
        console.error("Failed to load local storage", e);
    }
    return initialState;
};

const AppContext = createContext(initialState);

const reducer = (state, action) => {
    switch (action.type) {
        case 'SYNC_DATA':
            // FROM CLOUD: Update data but PRESERVE currentUser and local UI state
            return {
                ...state,
                users: action.payload.users || state.users,
                foodItems: action.payload.foodItems || state.foodItems,
                transactions: action.payload.transactions || state.transactions,
                systemUsers: action.payload.systemUsers || state.systemUsers,
                // Critical: Ensure currentUser is NEVER overwritten by cloud sync
                currentUser: state.currentUser,
                _isRemoteUpdate: true
            };

        case 'LOAD_DATA':
            // FROM LOCAL IMPORT: Treat as "Remote" update so we don't immediately echo it back to Cloud.
            // We only want to save if the user *changes* something after loading.
            return {
                ...state,
                ...action.payload,
                systemUsers: action.payload.systemUsers || state.systemUsers,
                _isRemoteUpdate: true // FIXED: Changed from false to true to prevent overwrite loop
            };

        // --- AUTH & SYSTEM USERS ---
        case 'LOGIN':
            return {
                ...state,
                currentUser: action.payload,
                _isRemoteUpdate: false
            };
        case 'LOGOUT':
            return {
                ...state,
                currentUser: null,
                _isRemoteUpdate: false
            };
        case 'ADD_SYSTEM_USER':
            return { ...state, systemUsers: [...state.systemUsers, action.payload], _isRemoteUpdate: false };
        case 'UPDATE_SYSTEM_USER':
            return {
                ...state,
                systemUsers: state.systemUsers.map(u => u.id === action.payload.id ? action.payload : u),
                _isRemoteUpdate: false
            };
        case 'DELETE_SYSTEM_USER':
            return { ...state, systemUsers: state.systemUsers.filter(u => u.id !== action.payload), _isRemoteUpdate: false };

        // --- CLIENTS (STUDENTS/TEACHERS) ---
        case 'ADD_USER':
            return { ...state, users: [...state.users, action.payload], _isRemoteUpdate: false };

        case 'UPDATE_USER':
            return {
                ...state,
                users: state.users.map(u => u.id === action.payload.id ? action.payload : u),
                _isRemoteUpdate: false
            };

        case 'DELETE_USER':
            return { ...state, users: state.users.filter(u => u.id !== action.payload), _isRemoteUpdate: false };

        case 'ADD_FOOD':
            return { ...state, foodItems: [...state.foodItems, action.payload], _isRemoteUpdate: false };

        case 'UPDATE_FOOD':
            return {
                ...state,
                foodItems: state.foodItems.map(f => f.id === action.payload.id ? action.payload : f),
                _isRemoteUpdate: false
            };

        case 'DELETE_FOOD':
            return { ...state, foodItems: state.foodItems.filter(f => f.id !== action.payload), _isRemoteUpdate: false };

        case 'ADD_TRANSACTION':
            // When adding a transaction, we also need to update the user's balance
            const { userId, amount, type } = action.payload;
            const userIndex = state.users.findIndex(u => u.id === userId);
            if (userIndex === -1) return state;

            const updatedUser = { ...state.users[userIndex] };
            if (type === 'purchase') {
                updatedUser.balance += amount;
            } else if (type === 'payment') {
                updatedUser.balance -= amount;
            }

            const updatedUsers = [...state.users];
            updatedUsers[userIndex] = updatedUser;

            return {
                ...state,
                users: updatedUsers,
                transactions: [action.payload, ...state.transactions],
                _isRemoteUpdate: false
            };

        default:
            return state;
    }
};

// STORAGE_KEY is already defined at top of file
// const STORAGE_KEY = 'student_control_app_data';

export const AppProvider = ({ children }) => {
    const [state, dispatch] = useReducer(reducer, initialState, getInitialState);

    const [saveStatus, setSaveStatus] = React.useState('saved'); // 'saved', 'saving', 'error'

    // Initial Load & Real-time Sync with Firebase
    useEffect(() => {
        const docRef = doc(db, "schools", "faeats");

        const unsubscribe = onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();

                // Initialize default admin if systemUsers is empty in Cloud
                // Critical Fix: Ensure this happens immediately to prevent "missing admin" state
                if (!data.systemUsers || data.systemUsers.length === 0) {
                    console.warn("No systemUsers found in cloud. Injecting default admin.");
                    data.systemUsers = [{
                        id: 'admin-default',
                        username: 'admin',
                        password: 'admin',
                        name: 'ADMIN PRINCIPAL',
                        role: 'admin'
                    }];
                }

                dispatch({ type: 'SYNC_DATA', payload: data });
                setSaveStatus('saved'); // Confirmed sync
                console.log("Data synced from Firebase Cloud");
            } else {
                console.log("No such document! Initializing with default admin...");
                const defaultData = {
                    users: [],
                    foodItems: [],
                    transactions: [],
                    systemUsers: [{
                        id: 'admin-default',
                        username: 'admin',
                        password: 'admin',
                        name: 'ADMIN PRINCIPAL',
                        role: 'admin'
                    }]
                };

                // Dispatch locally immediately
                dispatch({ type: 'SYNC_DATA', payload: defaultData });

                // Force save to Cloud immediately to create the document
                setDoc(docRef, defaultData, { merge: true }).then(() => {
                    console.log("Default database created in Cloud");
                }).catch(err => console.error("Error creating default DB:", err));
            }
        }, (error) => {
            console.error("Firebase sync error:", error);
            setSaveStatus('error');
            // Fallback to local storage (Read-only backup)
            const savedData = localStorage.getItem(STORAGE_KEY);
            if (savedData) {
                dispatch({ type: 'LOAD_DATA', payload: JSON.parse(savedData) });
            }
        });

        // Cleanup listener on unmount
        return () => unsubscribe();
    }, []);

    // Save to Firebase (Cloud) and Local Storage (Backup) on change
    useEffect(() => {
        // Don't save if state is still initial/loading
        if (state === initialState) return;

        // If this change came from the Cloud, don't echo it back!
        if (state._isRemoteUpdate) {
            return;
        }

        const dataToSave = {
            users: state.users,
            foodItems: state.foodItems,
            transactions: state.transactions,
            systemUsers: state.systemUsers,
            _updatedAt: Date.now() // Always update timestamp on save
        };

        const dataString = JSON.stringify(dataToSave);

        // OPTIMIZATION: Check if data actually changed before verifying local storage or cloud
        // This prevents 'LOGIN' or other UI states from triggering a database write loop
        const lastSaved = localStorage.getItem(STORAGE_KEY);
        if (lastSaved === dataString) {
            // Data hasn't changed, just return. 
            // Unless we are in 'error' state, we might want to retry? 
            // For now, assume if local storage matches, we are good.
            if (saveStatus !== 'error') return;
        }

        // Local Storage (Instant Backup)
        localStorage.setItem(STORAGE_KEY, dataString);

        setSaveStatus('saving');

        // Firebase Cloud (Debounced)
        const timeoutId = setTimeout(async () => {
            try {
                // ADDED TIMEOUT RACE: If Firebase takes > 10s, treat as error
                const savePromise = setDoc(doc(db, "schools", "faeats"), dataToSave, { merge: true });
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 10000));

                await Promise.race([savePromise, timeoutPromise]);

                console.log("Auto-saved to Firebase");
                setSaveStatus('saved');
            } catch (error) {
                console.error("Auto-save to Cloud failed", error);
                setSaveStatus('error');
            }
        }, 500); // 500ms debounce

        return () => clearTimeout(timeoutId);
    }, [state]);

    // Context Actions
    const addUser = (user) => dispatch({ type: 'ADD_USER', payload: user });
    const updateUser = (user) => dispatch({ type: 'UPDATE_USER', payload: user });
    const deleteUser = (userId) => dispatch({ type: 'DELETE_USER', payload: userId });

    const addFood = (food) => dispatch({ type: 'ADD_FOOD', payload: food });
    const updateFood = (food) => dispatch({ type: 'UPDATE_FOOD', payload: food });
    const deleteFood = (foodId) => dispatch({ type: 'DELETE_FOOD', payload: foodId });

    const addTransaction = (transaction) => dispatch({ type: 'ADD_TRANSACTION', payload: transaction });

    // Auth Actions
    const login = (username, password) => {
        // Simple authentication check
        const user = state.systemUsers.find(u => u.username === username && u.password === password);
        if (user) {
            dispatch({ type: 'LOGIN', payload: user });
            return true;
        }
        return false;
    };

    const logout = () => dispatch({ type: 'LOGOUT' });

    const addSystemUser = (user) => dispatch({ type: 'ADD_SYSTEM_USER', payload: user });
    const updateSystemUser = (user) => dispatch({ type: 'UPDATE_SYSTEM_USER', payload: user });
    const deleteSystemUser = (userId) => dispatch({ type: 'DELETE_SYSTEM_USER', payload: userId });

    return (
        <AppContext.Provider value={{
            state,
            saveStatus, // Expose status
            addUser, updateUser, deleteUser,
            addFood, updateFood, deleteFood,
            addTransaction,
            loadData: (data) => dispatch({ type: 'LOAD_DATA', payload: data }),
            login, logout, addSystemUser, updateSystemUser, deleteSystemUser
        }}>
            {children}
        </AppContext.Provider>
    );
};

export const useAppStore = () => useContext(AppContext);
