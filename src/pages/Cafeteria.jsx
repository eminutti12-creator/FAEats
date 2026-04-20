import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppStore } from '../context/AppContext';
import { Button, Input, Card, Select } from '../components/ui';
import { Plus, Trash2, ShoppingCart, CreditCard, Coffee, User, UtensilsCrossed, Edit2, Wallet as WalletIcon } from 'lucide-react';
import { initMercadoPago, Wallet } from '@mercadopago/sdk-react';

// Initialize Mercado Pago with your Public Key
// Standard way in Vite is using import.meta.env
if (import.meta.env.VITE_MP_PUBLIC_KEY) {
    initMercadoPago(import.meta.env.VITE_MP_PUBLIC_KEY);
} else {
    console.warn("Mercado Pago Public Key not found in Environment Variables.");
}

const Cafeteria = () => {
    const { state, addFood, updateFood, deleteFood, addTransaction, addTransactionsBulk } = useAppStore();
    const location = useLocation();
    const [activeTab, setActiveTab] = useState('pos'); // 'pos' | 'menu' | 'payment'

    // Auto-set tab based on URL
    useEffect(() => {
        if (location.pathname === '/inventory') {
            setActiveTab('menu');
        } else if (location.pathname === '/pos') {
            setActiveTab('pos');
        }
    }, [location.pathname]);

    // UUID generator safe for all contexts
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    // POS State
    const [selecteduserId, setSelectedUserId] = useState('');
    const [cart, setCart] = useState([]); // Array of { foodId, quantity, ...food }

    // Menu State
    const [foodForm, setFoodForm] = useState({ name: '', cost: '', category: 'Food' });
    const [isManualCategory, setIsManualCategory] = useState(false);
    const [editingId, setEditingId] = useState(null);

    // Payment State
    const [paymentAmount, setPaymentAmount] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

    // Mercado Pago State
    const [preferenceId, setPreferenceId] = useState(null);
    const [isPayerLoading, setIsPayerLoading] = useState(false);

    // Handle Payment Results from Redirect
    useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        const paymentStatus = queryParams.get('payment');
        
        if (paymentStatus === 'success') {
            alert('¡Pago completado con éxito a través de Mercado Pago!');
        } else if (paymentStatus === 'failure') {
            alert('El pago no pudo completarse. Por favor, intenta de nuevo.');
        }
    }, [location.search]);

    // ... (POS Logic omitted for brevity) ...

    // --- POS Logic ---
    const addToCart = (food) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === food.id);
            if (existing) {
                return prev.map(item => item.id === food.id ? { ...item, quantity: item.quantity + 1 } : item);
            }
            return [...prev, { ...food, quantity: 1 }];
        });
    };

    const removeFromCart = (foodId) => {
        setCart(prev => prev.filter(item => item.id !== foodId));
    };

    const cartTotal = cart.reduce((sum, item) => sum + (item.cost * item.quantity), 0);

    // Calculate number of days selected
    const getDaysCount = () => {
        if (!startDate || !endDate) return 1;
        const start = new Date(`${startDate}T12:00:00`);
        const end = new Date(`${endDate}T12:00:00`);
        if (end < start) return 1;
        
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end days
        return diffDays;
    };

    const daysCount = getDaysCount();
    const finalTotal = cartTotal * daysCount;

    const handleCheckout = () => {
        if (!selecteduserId || cart.length === 0) return;
        if (!startDate || !endDate) return;

        const start = new Date(`${startDate}T12:00:00`);
        const end = new Date(`${endDate}T12:00:00`);
        
        if (end < start) {
            alert('La fecha final no puede ser menor a la inicial.');
            return;
        }

        const current = new Date(start);
        const transactions = [];
        let dayCounter = 0;

        while (current <= end) {
            transactions.push({
                id: `${generateId()}-${dayCounter}`,
                userId: selecteduserId,
                date: new Date(current).toISOString(),
                type: 'purchase',
                amount: cartTotal,
                items: cart.map(({ id, quantity, name, cost }) => ({ foodId: id, quantity, name, cost }))
            });
            current.setDate(current.getDate() + 1);
            dayCounter++;
        }

        addTransactionsBulk(transactions);

        setCart([]);
        setSelectedUserId('');
        alert(`¡Compra registrada para ${transactions.length} día(s)!`);
    };

    const handleMercadoPagoPayment = async () => {
        if (!selecteduserId || cart.length === 0) return;
        setIsPayerLoading(true);

        try {
            const response = await fetch('/api/create-preference', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: cart.map(item => ({
                        name: item.name,
                        quantity: item.quantity * daysCount,
                        cost: item.cost
                    })),
                    external_reference: selecteduserId,
                    payer: {
                        name: selectedUser?.name,
                        // email: selectedUser?.email // if available
                    }
                })
            });

            const data = await response.json();
            if (data.id) {
                setPreferenceId(data.id);
            } else {
                throw new Error(data.message || 'Error al crear la preferencia de pago');
            }
        } catch (error) {
            console.error('MP Integration Error:', error);
            alert('Error al conectar con Mercado Pago: ' + error.message);
        } finally {
            setIsPayerLoading(false);
        }
    };

    // --- Payment Logic ---
    const handlePayment = (e) => {
        e.preventDefault();
        if (!selecteduserId || !paymentAmount || !paymentDate) return;

        addTransaction({
            id: generateId(),
            userId: selecteduserId,
            date: new Date(`${paymentDate}T12:00:00`).toISOString(),
            type: 'payment',
            amount: parseFloat(paymentAmount),
        });

        setPaymentAmount('');
        setSelectedUserId('');
        alert('¡Pago registrado!');
    };

    // --- Menu Logic ---
    const handleAddFood = (e) => {
        e.preventDefault();
        if (!foodForm.name || !foodForm.cost) return;

        if (editingId) {
            updateFood({
                id: editingId,
                name: foodForm.name,
                cost: parseFloat(foodForm.cost),
                category: foodForm.category
            });
            alert('Artículo actualizado correctamente.');
        } else {
            addFood({
                id: generateId(),
                name: foodForm.name,
                cost: parseFloat(foodForm.cost),
                category: foodForm.category
            });
        }

        setFoodForm({ name: '', cost: '', category: 'Food' });
        setEditingId(null);
        setIsManualCategory(false);
    };

    const handleEdit = (food) => {
        setFoodForm({ name: food.name, cost: food.cost, category: food.category });
        setEditingId(food.id);
        setIsManualCategory(!['Food', 'Drink', 'Snack'].includes(food.category));
    };

    const isParent = state.currentUser?.role === 'parent';
    const selectableUsers = isParent 
        ? state.users.filter(u => u.parentId === state.currentUser?.id)
        : state.users;

    const selectedUser = state.users.find(u => u.id === selecteduserId);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <UtensilsCrossed className="text-orange-500" />
                    Cafetería
                </h2>
                <div className="flex gap-2">
                    <Button variant={activeTab === 'pos' ? 'primary' : 'ghost'} onClick={() => setActiveTab('pos')}>
                        <ShoppingCart size={18} /> Punto de Venta
                    </Button>
                    {!isParent && (
                        <>
                            <Button variant={activeTab === 'payment' ? 'primary' : 'ghost'} onClick={() => setActiveTab('payment')}>
                                <CreditCard size={18} /> Pagos
                            </Button>
                            <Button variant={activeTab === 'menu' ? 'primary' : 'ghost'} onClick={() => setActiveTab('menu')}>
                                <Coffee size={18} /> Menú
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {activeTab === 'pos' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Food Selection */}
                    <div className="lg:col-span-2 space-y-4">
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                            <h3 className="font-semibold mb-4 text-gray-700">Seleccionar Artículos</h3>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                {state.foodItems
                                    .filter(item => !['Mensualidad', 'Inscripción', 'Uniforme'].includes(item.category))
                                    .map(food => (
                                        <button
                                            key={food.id}
                                            onClick={() => addToCart(food)}
                                            className="flex flex-col items-center justify-center p-4 rounded-xl border border-gray-100 bg-gray-50 hover:bg-blue-50 hover:border-blue-200 transition-all text-center group"
                                        >
                                            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center mb-2 shadow-sm text-2xl group-hover:scale-110 transition-transform">
                                                {food.category === 'Drink' ? '🥤' :
                                                    food.category === 'Food' ? '🍔' :
                                                        food.category === 'Snack' ? '🥨' : '🍴'}
                                            </div>
                                            <span className="font-medium text-gray-900">{food.name}</span>
                                            <span className="text-xs text-gray-500 mb-1">{food.category}</span>
                                            <span className="text-sm font-bold text-blue-600">${food.cost.toFixed(2)}</span>
                                        </button>
                                    ))}
                                {state.foodItems.filter(item => !['Mensualidad', 'Inscripción', 'Uniforme'].includes(item.category)).length === 0 && (
                                    <div className="col-span-full text-center py-8 text-gray-400">
                                        No hay artículos disponibles. Ve a la pestaña Menú para agregar algunos.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Cart & Checkout */}
                    <Card title="Orden Actual" className="h-fit">
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <Input
                                    label="Fecha Inicial"
                                    type="date"
                                    value={startDate}
                                    onChange={e => setStartDate(e.target.value)}
                                />
                                <Input
                                    label="Fecha Final"
                                    type="date"
                                    value={endDate}
                                    onChange={e => setEndDate(e.target.value)}
                                />
                            </div>
                            <Select
                                label={isParent ? "Seleccionar Hijo/a" : "Seleccionar Usuario"}
                                value={selecteduserId}
                                onChange={e => setSelectedUserId(e.target.value)}
                                options={[
                                    { value: '', label: isParent ? 'Selecciona un hijo...' : 'Selecciona un usuario...' },
                                    ...selectableUsers.map(u => ({ value: u.id, label: `${u.name} (${u.type === 'student' ? 'Estudiante' : 'Maestro'})` }))
                                ]}
                            />

                            {selectedUser && (
                                <div className={`p-3 rounded-lg text-sm flex justify-between ${selectedUser.balance > 0 ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                                    <span>Saldo Actual:</span>
                                    <span className="font-bold">${selectedUser.balance.toFixed(2)}</span>
                                </div>
                            )}

                            <div className="border-t border-gray-100 my-4 pt-4 space-y-2 max-h-64 overflow-y-auto">
                                {cart.map(item => (
                                    <div key={item.id} className="flex justify-between items-center text-sm">
                                        <div className="flex gap-2 items-center">
                                            <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium">{item.quantity}</span>
                                            <span>{item.name}</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="font-medium">${(item.cost * item.quantity).toFixed(2)}</span>
                                            <button onClick={() => removeFromCart(item.id)} className="text-gray-400 hover:text-red-500">
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                {cart.length === 0 && <p className="text-center text-gray-400 py-4">El carrito está vacío</p>}
                            </div>

                            <div className="border-t border-gray-100 pt-4">
                                {daysCount > 1 && (
                                    <div className="flex justify-between items-center text-sm text-gray-500 mb-2">
                                        <span>Total por día ({daysCount} días)</span>
                                        <span>${cartTotal.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between items-center text-lg font-bold mb-4">
                                    <span>{daysCount > 1 ? 'Total Acumulado' : 'Total'}</span>
                                    <span className={daysCount > 1 ? 'text-blue-600' : ''}>${finalTotal.toFixed(2)}</span>
                                </div>
                                <div className="space-y-2">
                                    <Button
                                        className="w-full"
                                        onClick={handleCheckout}
                                        disabled={!selecteduserId || cart.length === 0}
                                    >
                                        Confirmar Compra (A cuenta)
                                    </Button>

                                    {/* Mercado Pago Integration */}
                                    {preferenceId ? (
                                        <div className="animate-in fade-in zoom-in duration-300">
                                            <Wallet 
                                                initialization={{ preferenceId }} 
                                                customization={{ texts: { valueProp: 'smart_option' } }}
                                            />
                                            <Button 
                                                variant="ghost" 
                                                size="sm" 
                                                className="w-full mt-1 text-xs"
                                                onClick={() => setPreferenceId(null)}
                                            >
                                                Cancelar pago digital
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button
                                            variant="outline"
                                            className="w-full bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 flex items-center justify-center gap-2"
                                            onClick={handleMercadoPagoPayment}
                                            disabled={!selecteduserId || cart.length === 0 || isPayerLoading}
                                        >
                                            <WalletIcon size={18} />
                                            {isPayerLoading ? 'Procesando...' : 'Pagar ahora (Mercado Pago)'}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            )}

            {activeTab === 'payment' && (
                <div className="max-w-md mx-auto">
                    <Card title="Registrar Pago">
                        <form onSubmit={handlePayment} className="space-y-4">
                            <Input
                                type="date"
                                label="Fecha del Pago"
                                value={paymentDate}
                                onChange={e => setPaymentDate(e.target.value)}
                            />
                            <Select
                                label="Seleccionar Usuario"
                                value={selecteduserId}
                                onChange={e => setSelectedUserId(e.target.value)}
                                options={[
                                    { value: '', label: 'Selecciona un usuario...' },
                                    ...state.users.map(u => ({ value: u.id, label: `${u.name} (${u.type === 'student' ? 'Estudiante' : 'Maestro'})` }))
                                ]}
                            />

                            {selectedUser && (
                                <div className="bg-gray-50 p-4 rounded-lg text-center mb-4">
                                    <p className="text-sm text-gray-500">Deuda Actual</p>
                                    <p className={`text-2xl font-bold ${selectedUser.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                        ${selectedUser.balance.toFixed(2)}
                                    </p>
                                </div>
                            )}

                            <Input
                                label="Monto del Pago ($)"
                                type="number"
                                min="0"
                                step="0.01"
                                value={paymentAmount}
                                onChange={e => setPaymentAmount(e.target.value)}
                                required
                            />
                            <Button type="submit" className="w-full" disabled={!selecteduserId}>
                                Registrar Pago
                            </Button>
                        </form>
                    </Card>
                </div>
            )}

            {activeTab === 'menu' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card title="Agregar Nuevo Artículo">
                        <form onSubmit={handleAddFood} className="space-y-4">
                            <Input
                                label="Nombre del Artículo"
                                value={foodForm.name}
                                onChange={e => setFoodForm({ ...foodForm, name: e.target.value })}
                                required
                            />
                            <Input
                                label="Costo ($)"
                                type="number"
                                step="0.5"
                                value={foodForm.cost}
                                onChange={e => setFoodForm({ ...foodForm, cost: e.target.value })}
                                required
                            />
                            <div className="flex items-center gap-2 mb-4 bg-gray-50 p-2 rounded-lg">
                                <input
                                    type="checkbox"
                                    id="manualCategory"
                                    className="w-4 h-4 text-blue-600 rounded"
                                    checked={isManualCategory}
                                    onChange={(e) => setIsManualCategory(e.target.checked)}
                                />
                                <label htmlFor="manualCategory" className="text-sm font-medium text-gray-700 cursor-pointer select-none">
                                    Nueva Categoría
                                </label>
                            </div>

                            {isManualCategory ? (
                                <Input
                                    label="Nombre de la Categoría"
                                    placeholder="ej. Postres"
                                    value={foodForm.category}
                                    onChange={e => setFoodForm({ ...foodForm, category: e.target.value })}
                                    required
                                />
                            ) : (
                                <Select
                                    label="Categoría"
                                    value={foodForm.category}
                                    onChange={e => setFoodForm({ ...foodForm, category: e.target.value })}
                                    options={[
                                        { value: 'Food', label: 'Comida' },
                                        { value: 'Drink', label: 'Bebida' },
                                        { value: 'Snack', label: 'Snack' }
                                    ]}
                                />
                            )}
                            <div className="flex gap-2">
                                <Button type="submit" className="w-full">{editingId ? 'Actualizar Artículo' : 'Agregar Artículo'}</Button>
                                {editingId && (
                                    <Button type="button" variant="ghost" className="w-full" onClick={() => {
                                        setEditingId(null);
                                        setFoodForm({ name: '', cost: '', category: 'Food' });
                                        setIsManualCategory(false);
                                    }}>
                                        Cancelar
                                    </Button>
                                )}
                            </div>
                        </form>
                    </Card>

                    <Card title="Menú Actual">
                        <div className="space-y-2">
                            {state.foodItems
                                .filter(item => !['Mensualidad', 'Inscripción', 'Uniforme'].includes(item.category))
                                .map(food => (
                                    <div key={food.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-100">
                                        <div>
                                            <p className="font-medium text-gray-900">{food.name}</p>
                                            <p className="text-xs text-gray-500">
                                                {food.category === 'Food' ? 'Comida' :
                                                    food.category === 'Drink' ? 'Bebida' :
                                                        food.category === 'Snack' ? 'Snack' : food.category}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="font-bold text-gray-700">${food.cost.toFixed(2)}</span>
                                            <div className="flex gap-1">
                                                <button onClick={() => handleEdit(food)} className="text-gray-400 hover:text-blue-500">
                                                    <Edit2 size={16} />
                                                </button>
                                                <button onClick={() => deleteFood(food.id)} className="text-gray-400 hover:text-red-500">
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            {state.foodItems.filter(item => !['Mensualidad', 'Inscripción', 'Uniforme'].includes(item.category)).length === 0 && (
                                <p className="text-gray-400 text-center py-4">No hay artículos aún.</p>
                            )}
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default Cafeteria;
