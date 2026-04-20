import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { Button, Input, Card, Select } from '../components/ui';
import { CreditCard, Wallet, Shirt, BookOpen, Edit2, Trash2, History, FileCheck, ExternalLink, Check, X } from 'lucide-react';

const FeesPage = () => {
    console.log("FeesPage component rendering...");

    // UUID generator safe for all contexts
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    const { state, addFood, updateFood, deleteFood, addTransaction, deleteTransaction, updatePendingPayment, deletePendingPayment } = useAppStore();
    const [activeTab, setActiveTab] = useState('assign');

    // Safely access state
    const foodItems = state?.foodItems || [];
    const users = state?.users || [];

    const schoolFeeCategories = ['Mensualidad', 'Inscripción', 'Uniforme'];
    const feeItems = foodItems.filter(item => schoolFeeCategories.includes(item.category));
    const isParent = state.currentUser?.role === 'parent';
    const isTeacher = state.currentUser?.role === 'teacher';
    const allSelectableUsers = users.filter(u => u.type === 'student' || u.type === 'teacher');
    const students = isParent 
        ? allSelectableUsers.filter(u => u.parentId === state.currentUser?.id)
        : isTeacher 
            ? allSelectableUsers.filter(u => u.id === state.currentUser?.teacherId)
            : allSelectableUsers;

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
    // History Tab State
    const [historyStudentId, setHistoryStudentId] = useState('');
    const [historyStartDate, setHistoryStartDate] = useState('');
    const [historyEndDate, setHistoryEndDate] = useState('');
    const [deleteConfirmId, setDeleteConfirmId] = useState(null);

    const filteredHistoryTransactions = state.transactions
        .filter(t => t.userId === historyStudentId)
        .filter(t => {
            if (!historyStartDate && !historyEndDate) return true;
            const txDate = new Date(t.date);
            txDate.setHours(0, 0, 0, 0);

            const start = historyStartDate ? new Date(historyStartDate + "T00:00:00") : null;
            const end = historyEndDate ? new Date(historyEndDate + "T23:59:59") : null;

            if (start && txDate < start) return false;
            if (end && txDate > end) return false;

            return true;
        })
        .sort((a, b) => new Date(b.date) - new Date(a.date));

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

    const handleApprovePayment = async (pp) => {
        const confirmApprove = window.confirm(`¿Aprobar pago de $${pp.amount} para ${pp.studentName}?`);
        if (!confirmApprove) return;

        try {
            // 1. Register the payment transaction
            await addTransaction({
                id: generateId(),
                userId: pp.studentId,
                date: new Date().toISOString(),
                type: 'payment',
                amount: pp.amount,
                notes: `Validado: ${pp.concept} (MP/Ref: ${pp.id.substring(0, 8)})`
            });

            // 2. Clear/Update pending payment status
            await updatePendingPayment({ ...pp, status: 'approved', approvedAt: new Date().toISOString() });
            
            // Optional: delete or keep as record? User said "limpiar ese pago"
            // I'll keep it as approved so they can filter, or delete if they want it gone.
            // Let's delete it to "clear" the list as requested.
            await deletePendingPayment(pp.id);
            
            alert("Pago aprobado y saldo actualizado.");
        } catch (error) {
            console.error("Approval error:", error);
            alert("Error al aprobar: " + error.message);
        }
    };

    const handleRejectPayment = async (pp) => {
        const reason = window.prompt("Motivo del rechazo (opcional):");
        if (reason === null) return;

        try {
            await updatePendingPayment({ ...pp, status: 'rejected', rejectionReason: reason });
            // For rejecting, maybe keep it so the parent sees it failed, 
            // but the user said "limpiar" when admin is in agreement.
            // Let's just delete for now to "clean" the list.
            await deletePendingPayment(pp.id);
            alert("Pago rechazado.");
        } catch (error) {
            alert("Error: " + error.message);
        }
    };

    const pendingPayments = state.pendingPayments?.filter(p => p.status === 'pending') || [];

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
                    {!isParent && (
                        <>
                            <Button variant={activeTab === 'concepts' ? 'primary' : 'ghost'} onClick={() => setActiveTab('concepts')}>
                                <Shirt size={18} /> Conceptos
                            </Button>
                            <Button variant={activeTab === 'history' ? 'primary' : 'ghost'} onClick={() => setActiveTab('history')}>
                                <History size={18} /> Historial
                            </Button>
                            <Button variant={activeTab === 'validar' ? 'primary' : 'ghost'} onClick={() => setActiveTab('validar')} className="relative">
                                <FileCheck size={18} /> Validar Pagos
                                {pendingPayments.length > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-red-500 h-4 w-4 rounded-full border-2 border-white"></span>
                                )}
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {activeTab === 'assign' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card title="Asignar Nuevo Cargo">
                        <div className="space-y-4">
                            <Input type="date" label="Fecha" value={customDate} onChange={e => setCustomDate(e.target.value)} />
                            <Select
                                label={isParent ? "Hijo/a" : isTeacher ? "Mi Cuenta" : "Alumno/Maestro"}
                                value={selectedStudentId}
                                onChange={e => setSelectedStudentId(e.target.value)}
                                options={[{ value: '', label: isParent ? 'Selecciona un hijo...' : isTeacher ? 'Seleccionar...' : 'Seleccionar...' }, ...students.map(s => ({ value: s.id, label: s.name + (s.type === 'teacher' ? ' (M)' : '') }))]}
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
                            <Button className="w-full" onClick={handleAssignCharge} disabled={!selectedStudentId}>Confirmar</Button>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                    <Card title="Registrar Pago">
                        <form onSubmit={handlePayment} className="space-y-4">
                            <Input type="date" label="Fecha" value={customDate} onChange={e => setCustomDate(e.target.value)} />
                            <Select
                                label={isParent ? "Hijo/a" : isTeacher ? "Mi Cuenta" : "Alumno/Maestro"}
                                value={paymentUserId}
                                onChange={e => setPaymentUserId(e.target.value)}
                                options={[{ value: '', label: isParent ? 'Selecciona un hijo...' : isTeacher ? 'Seleccionar...' : 'Seleccionar...' }, ...students.map(s => ({ value: s.id, label: s.name + (s.type === 'teacher' ? ' (M)' : '') }))]}
                            />
                            {selectedPaymentUser && (
                                <div className="text-center p-4 bg-gray-50 rounded">
                                    <p>Deuda: ${selectedPaymentUser.balance.toFixed(2)}</p>
                                </div>
                            )}
                            <Input type="number" label="Monto" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} />
                            <Button type="submit" className="w-full" disabled={!paymentUserId}>Registrar Pago</Button>
                        </form>
                    </Card>

                    {/* SECCIÓN EDITABLE DE BBVA */}
                    <Card title="Pago vía Transferencia (BBVA)">
                        <div className="space-y-4">
                            <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                                <h4 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                                    <CreditCard size={18} />
                                    Datos Bancarios para Inscripción/Colegiatura
                                </h4>
                                <div className="space-y-3 text-sm text-blue-800">
                                    <div className="flex justify-between border-b border-blue-100 pb-1">
                                        <span className="opacity-75">Banco:</span>
                                        <span className="font-bold">BBVA Bancomer</span>
                                    </div>
                                    <div className="flex justify-between border-b border-blue-100 pb-1">
                                        <span className="opacity-75">Titular:</span>
                                        <span className="font-bold">Fundación Académica EATS S.C.</span>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <span className="opacity-75">CLABE Interbancaria:</span>
                                        <span className="font-mono font-bold bg-white p-2 rounded text-center tracking-wider border border-blue-200">
                                            0123 4567 8901 2345 67
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <span className="opacity-75">Concepto/Referencia:</span>
                                        <span className="italic">"Nombre del Alumno - Grado"</span>
                                    </div>
                                </div>
                            </div>
                            <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-100 italic">
                                <p><strong>Nota:</strong> Una vez realizada la transferencia, favor de notificar al administrador o subir el comprobante para que tu saldo se actualice en el sistema.</p>
                            </div>
                        </div>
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

            {activeTab === 'validar' && (
                <div className="space-y-4">
                    <Card title={`Comprobantes Pendientes (${pendingPayments.length})`}>
                        {pendingPayments.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 uppercase text-xs text-gray-700">
                                        <tr>
                                            <th className="px-4 py-3">Fecha</th>
                                            <th className="px-4 py-3">Alumno</th>
                                            <th className="px-4 py-3">Concepto</th>
                                            <th className="px-4 py-3">Monto</th>
                                            <th className="px-4 py-3">Evidencia</th>
                                            <th className="px-4 py-3 text-center">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {pendingPayments.map(pp => (
                                            <tr key={pp.id} className="hover:bg-gray-50">
                                                <td className="px-4 py-3">{new Date(pp.date).toLocaleDateString()}</td>
                                                <td className="px-4 py-3 font-medium">{pp.studentName}</td>
                                                <td className="px-4 py-3 text-gray-600">{pp.concept}</td>
                                                <td className="px-4 py-3 font-bold text-blue-600">${pp.amount.toFixed(2)}</td>
                                                <td className="px-4 py-3">
                                                    {pp.imageUrl ? (
                                                        <a 
                                                            href={pp.imageUrl} 
                                                            target="_blank" 
                                                            rel="noopener noreferrer" 
                                                            className="flex items-center gap-1 text-blue-500 hover:underline"
                                                        >
                                                            <ExternalLink size={14} /> Ver Ticket
                                                        </a>
                                                    ) : 'Sin imagen'}
                                                </td>
                                                <td className="px-4 py-3 text-center space-x-2">
                                                    <button 
                                                        onClick={() => handleApprovePayment(pp)}
                                                        className="p-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors"
                                                        title="Aprobar Pago"
                                                    >
                                                        <Check size={18} />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleRejectPayment(pp)}
                                                        className="p-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                                                        title="Rechazar"
                                                    >
                                                        <X size={18} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="text-center py-12 text-gray-400">
                                <FileCheck size={48} className="mx-auto mb-3 opacity-20" />
                                <p>No hay pagos pendientes de validación.</p>
                            </div>
                        )}
                    </Card>
                </div>
            )}
        </div>
    );
};

export default FeesPage;
