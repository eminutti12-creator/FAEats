import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { Button, Input, Card, Select } from '../components/ui';
import { CreditCard, Wallet, Shirt, BookOpen, Edit2, Trash2 } from 'lucide-react';

const FeesPage = () => {
    console.log("FeesPage component rendering...");

    // UUID generator safe for all contexts
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    const { state, addFood, updateFood, deleteFood, addTransaction } = useAppStore();
    const [activeTab, setActiveTab] = useState('assign');

    // Safely access state
    const foodItems = state?.foodItems || [];
    const users = state?.users || [];

    const schoolFeeCategories = ['Mensualidad', 'Inscripción', 'Uniforme'];
    const feeItems = foodItems.filter(item => schoolFeeCategories.includes(item.category));
    const students = users.filter(u => u.type === 'student');

    // States
    const [selectedStudentId, setSelectedStudentId] = useState('');
    const [selectedFeeId, setSelectedFeeId] = useState('');
    const [feeForm, setFeeForm] = useState({ name: '', cost: '', category: 'Mensualidad' });
    const [editingId, setEditingId] = useState(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentUserId, setPaymentUserId] = useState('');
    const [customDate, setCustomDate] = useState(new Date().toISOString().split('T')[0]);
    const [isManualCharge, setIsManualCharge] = useState(false);
    const [manualChargeForm, setManualChargeForm] = useState({ name: '', cost: '' });

    // Handlers
    const handleAssignCharge = () => {
        if (!selectedStudentId) return;

        const dateToUse = new Date(customDate).toISOString();

        if (isManualCharge) {
            if (!manualChargeForm.name || !manualChargeForm.cost) return;

            addTransaction({
                id: generateId(),
                userId: selectedStudentId,
                date: dateToUse,
                type: 'purchase',
                amount: parseFloat(manualChargeForm.cost),
                items: [{
                    foodId: generateId(),
                    quantity: 1,
                    name: manualChargeForm.name,
                    cost: parseFloat(manualChargeForm.cost)
                }]
            });
            alert('Cargo manual asignado correctamente.');
            setManualChargeForm({ name: '', cost: '' });
        } else {
            const feeItem = feeItems.find(i => i.id === selectedFeeId);
            if (!feeItem) return;

            addTransaction({
                id: generateId(),
                userId: selectedStudentId,
                date: dateToUse,
                type: 'purchase',
                amount: feeItem.cost,
                items: [{ foodId: feeItem.id, quantity: 1, name: feeItem.name, cost: feeItem.cost }]
            });
            alert(`Cargo de ${feeItem.name} asignado correctamente.`);
            setSelectedFeeId('');
        }
        setSelectedStudentId('');
    };

    const handlePayment = (e) => {
        e.preventDefault();
        if (!paymentUserId || !paymentAmount) return;

        addTransaction({
            id: generateId(),
            userId: paymentUserId,
            date: new Date(customDate).toISOString(),
            type: 'payment',
            amount: parseFloat(paymentAmount),
        });

        setPaymentAmount('');
        setPaymentUserId('');
        alert('Pago registrado correctamente.');
    };

    const handleAddFeeConcept = (e) => {
        e.preventDefault();
        if (!feeForm.name || !feeForm.cost) return;

        const feeData = {
            name: feeForm.name,
            cost: parseFloat(feeForm.cost),
            category: feeForm.category
        };

        if (editingId) {
            updateFood({ ...feeData, id: editingId });
            alert('Concepto actualizado correctamente.');
        } else {
            addFood({ ...feeData, id: generateId() });
        }

        setFeeForm({ name: '', cost: '', category: 'Mensualidad' });
        setEditingId(null);
    };

    const handleEdit = (item) => {
        setFeeForm({ name: item.name, cost: item.cost, category: item.category });
        setEditingId(item.id);
    };

    const selectedPaymentUser = users.find(u => u.id === paymentUserId);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <Wallet className="text-blue-600" />
                    Cuotas Escolares
                </h2>
                <div className="flex gap-2">
                    <Button variant={activeTab === 'assign' ? 'primary' : 'ghost'} onClick={() => setActiveTab('assign')}>
                        <BookOpen size={18} /> Asignar
                    </Button>
                    <Button variant={activeTab === 'payment' ? 'primary' : 'ghost'} onClick={() => setActiveTab('payment')}>
                        <CreditCard size={18} /> Pagos
                    </Button>
                    <Button variant={activeTab === 'concepts' ? 'primary' : 'ghost'} onClick={() => setActiveTab('concepts')}>
                        <Shirt size={18} /> Conceptos
                    </Button>
                </div>
            </div>

            {activeTab === 'assign' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card title="Asignar Nuevo Cargo">
                        <div className="space-y-4">
                            <Input type="date" label="Fecha" value={customDate} onChange={e => setCustomDate(e.target.value)} />
                            <Select
                                label="Alumno"
                                value={selectedStudentId}
                                onChange={e => setSelectedStudentId(e.target.value)}
                                options={[{ value: '', label: 'Seleccionar...' }, ...students.map(s => ({ value: s.id, label: s.name }))]}
                            />

                            <div className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                                <input type="checkbox" checked={isManualCharge} onChange={e => setIsManualCharge(e.target.checked)} />
                                <label>Cargo Manual</label>
                            </div>

                            {isManualCharge ? (
                                <>
                                    <Input label="Descripción" value={manualChargeForm.name} onChange={e => setManualChargeForm({ ...manualChargeForm, name: e.target.value })} />
                                    <Input type="number" label="Monto" value={manualChargeForm.cost} onChange={e => setManualChargeForm({ ...manualChargeForm, cost: e.target.value })} />
                                </>
                            ) : (
                                <Select
                                    label="Concepto"
                                    value={selectedFeeId}
                                    onChange={e => setSelectedFeeId(e.target.value)}
                                    options={[{ value: '', label: 'Seleccionar...' }, ...feeItems.map(f => ({ value: f.id, label: `${f.name} - $${f.cost}` }))]}
                                />
                            )}
                            <Button className="w-full" onClick={handleAssignCharge}>Confirmar</Button>
                        </div>
                    </Card>
                    <Card title="Conceptos Disponibles">
                        <div className="space-y-2">
                            {feeItems.map(item => (
                                <div key={item.id} className="flex justify-between p-2 border-b">
                                    <span>{item.name}</span>
                                    <span className="font-bold">${Number(item.cost).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            )}

            {activeTab === 'payment' && (
                <div className="max-w-md mx-auto">
                    <Card title="Registrar Pago">
                        <form onSubmit={handlePayment} className="space-y-4">
                            <Input type="date" label="Fecha" value={customDate} onChange={e => setCustomDate(e.target.value)} />
                            <Select
                                label="Alumno"
                                value={paymentUserId}
                                onChange={e => setPaymentUserId(e.target.value)}
                                options={[{ value: '', label: 'Seleccionar...' }, ...students.map(s => ({ value: s.id, label: s.name }))]}
                            />
                            {selectedPaymentUser && (
                                <div className="text-center p-4 bg-gray-50 rounded">
                                    <p>Deuda: ${selectedPaymentUser.balance.toFixed(2)}</p>
                                </div>
                            )}
                            <Input type="number" label="Monto" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} />
                            <Button type="submit" className="w-full">Registrar Pago</Button>
                        </form>
                    </Card>
                </div>
            )}

            {activeTab === 'concepts' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card title={editingId ? "Editar Concepto" : "Nuevo Concepto"}>
                        <form onSubmit={handleAddFeeConcept} className="space-y-4">
                            <Input label="Nombre" value={feeForm.name} onChange={e => setFeeForm({ ...feeForm, name: e.target.value })} />
                            <Input type="number" label="Costo" value={feeForm.cost} onChange={e => setFeeForm({ ...feeForm, cost: e.target.value })} />
                            <Select
                                label="Categoría"
                                value={feeForm.category}
                                onChange={e => setFeeForm({ ...feeForm, category: e.target.value })}
                                options={schoolFeeCategories.map(c => ({ value: c, label: c }))}
                            />
                            <div className="flex gap-2">
                                <Button type="submit" className="w-full">{editingId ? "Actualizar" : "Guardar"}</Button>
                                {editingId && <Button type="button" variant="ghost" onClick={() => { setEditingId(null); setFeeForm({ name: '', cost: '', category: 'Mensualidad' }); }}>Cancelar</Button>}
                            </div>
                        </form>
                    </Card>
                    <Card title="Lista de Conceptos">
                        <div className="space-y-2">
                            {feeItems.map(item => (
                                <div key={item.id} className="flex justify-between items-center p-2 border-b">
                                    <div>
                                        <p>{item.name}</p>
                                        <p className="text-xs text-gray-500">{item.category}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold">${Number(item.cost).toFixed(2)}</span>
                                        <button onClick={() => handleEdit(item)}><Edit2 size={16} /></button>
                                        <button onClick={() => deleteFood(item.id)}><Trash2 size={16} /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default FeesPage;
