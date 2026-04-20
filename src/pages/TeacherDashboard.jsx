import React from 'react';
import { useAppStore } from '../context/AppContext';
import { Card, Button, Input, Select } from '../components/ui';
import { Receipt, CreditCard, DollarSign, Download, Filter, CheckCircle, ShoppingCart, GraduationCap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TeacherDashboard = () => {
    const { state, addTransaction } = useAppStore();
    const { currentUser } = state;
    const navigate = useNavigate();

    // Find the teacher record linked to this system user
    const teacherRecord = state.users.find(u => u.id === currentUser?.teacherId && u.type === 'teacher');

    const [startDate, setStartDate] = React.useState('');
    const [endDate, setEndDate] = React.useState('');
    const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
    const [paymentForm, setPaymentForm] = React.useState({ concept: 'Tienda/Cafetería', amount: '', note: '' });

    // UUID generator safe for HTTP/older browsers
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    // Get transactions for this teacher
    const myTransactions = state.transactions
        .filter(t => t.userId === teacherRecord?.id)
        .filter(t => {
            if (!startDate && !endDate) return true;
            const txDate = new Date(t.date);
            txDate.setHours(0, 0, 0, 0);

            const start = startDate ? new Date(startDate + "T00:00:00") : null;
            const end = endDate ? new Date(endDate + "T23:59:59") : null;

            if (start && txDate < start) return false;
            if (end && txDate > end) return false;

            return true;
        })
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    const downloadCSV = (data, filename) => {
        const csvContent = "\uFEFF" + data.map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportReport = () => {
        const headers = ["Fecha", "Tipo", "Detalle", "Monto"];
        const rows = myTransactions.map(t => {
            const detail = t.items ? t.items.map(i => `${i.quantity}x ${i.name}`).join(' | ') : (t.notes || 'Pago a cuenta');
            return [
                new Date(t.date).toLocaleString().replace(/,/g, ''),
                t.type === 'purchase' ? 'CARGO' : 'PAGO',
                detail,
                t.amount.toFixed(2)
            ];
        });

        downloadCSV([headers, ...rows], `reporte_maestro_${currentUser?.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    };

    const openPaymentModal = () => {
        if (!teacherRecord) return;
        setPaymentForm({ concept: 'Tienda/Cafetería', amount: teacherRecord.balance, note: '' });
        setPaymentModalOpen(true);
    };

    const handleConfirmPayment = (e) => {
        e.preventDefault();
        if (!teacherRecord || !paymentForm.amount) return;

        const amountNum = parseFloat(paymentForm.amount);
        if (isNaN(amountNum) || amountNum <= 0) {
            alert("Agrega un monto válido.");
            return;
        }

        const noteString = `Pago: ${paymentForm.concept}` + (paymentForm.note ? ` - Ref: ${paymentForm.note}` : '');

        addTransaction({
            id: generateId(),
            userId: teacherRecord.id,
            date: new Date().toISOString(),
            type: 'payment',
            amount: amountNum,
            operator: currentUser.name,
            notes: noteString
        });

        setPaymentModalOpen(false);
        alert(`¡Pago registrado con éxito!`);
    };

    if (!currentUser || currentUser.role !== 'teacher') {
        return <div className="p-10 text-center text-red-500">Acceso no autorizado.</div>;
    }

    if (!teacherRecord) {
        return (
            <div className="p-10 text-center">
                <Card className="bg-orange-50 border-orange-200">
                    <p className="text-orange-700 font-bold">Error de Configuración</p>
                    <p className="text-orange-600 text-sm mt-2">
                        Tu usuario no está vinculado a un registro de Maestro. 
                        Contacta al administrador para vincular tu cuenta.
                    </p>
                </Card>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="mb-6 flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Hola, {currentUser.name}</h1>
                    <p className="text-gray-500 mt-1">
                        Portal del Docente
                    </p>
                </div>
                <Button variant="outline" onClick={handleExportReport} className="flex items-center gap-2">
                    <Download size={18} /> Exportar Reporte
                </Button>
            </div>

            {/* Teacher Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="relative overflow-hidden border-t-4 border-t-green-500">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-green-50 rounded-lg text-green-600">
                            <GraduationCap size={32} />
                        </div>
                        <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-white ${teacherRecord.balance > 0 ? 'bg-red-500' : 'bg-green-500'}`}>
                            {teacherRecord.name.charAt(0)}
                        </div>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900">{teacherRecord.name}</h3>
                    <p className="text-sm text-gray-500">{teacherRecord.department || 'Sin departamento'}</p>

                    <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                        <span className="text-gray-500 text-sm">Saldo Pendiente:</span>
                        <span className={`text-2xl font-bold ${teacherRecord.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            ${teacherRecord.balance.toFixed(2)}
                        </span>
                    </div>

                    {teacherRecord.balance > 0 && (
                        <div className="mt-6">
                            <Button 
                                onClick={openPaymentModal} 
                                className="w-full flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                            >
                                <CheckCircle size={18} className="mr-2" />
                                Registrar Pago
                            </Button>
                        </div>
                    )}
                </Card>

                <div className="space-y-4">
                   <div className="bg-gradient-to-br from-blue-600 to-blue-700 p-6 rounded-xl shadow-lg text-white">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-white/20 rounded-lg">
                                <ShoppingCart size={24} className="text-white" />
                            </div>
                        </div>
                        <h3 className="text-lg font-bold mb-1">Cafetería Abierta</h3>
                        <p className="text-blue-100 text-sm mb-4">Puedes registrar tus compras directamente en el TPV.</p>
                        <Button 
                            variant="primary" 
                            className="bg-white text-blue-700 hover:bg-blue-50 w-full"
                            onClick={() => navigate('/pos')}
                        >
                            Ir a Cafetería
                        </Button>
                    </div>
                </div>
            </div>

            {/* Recent Transactions */}
            <div className="flex flex-col md:flex-row justify-between items-center mt-8 mb-4 gap-4">
                <h2 className="text-xl font-bold text-gray-800">Mis Movimientos</h2>
                <div className="flex items-center gap-2">
                    <Filter size={18} className="text-gray-400" />
                    <Input 
                        type="date" 
                        value={startDate} 
                        onChange={(e) => setStartDate(e.target.value)}
                        className="text-sm"
                    />
                    <span className="text-gray-400">a</span>
                    <Input 
                        type="date" 
                        value={endDate} 
                        onChange={(e) => setEndDate(e.target.value)}
                        className="text-sm"
                    />
                </div>
            </div>

            <Card>
                {myTransactions.length > 0 ? (
                    <div className="divide-y divide-gray-100">
                        {myTransactions.map(t => (
                            <div key={t.id} className="py-4 flex items-center justify-between hover:bg-gray-50 px-2 rounded transition-colors">
                                <div className="flex items-center gap-4">
                                    <div className={`p-2 rounded-full ${t.type === 'purchase' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'}`}>
                                        {t.type === 'purchase' ? <CreditCard size={20} /> : <Receipt size={20} />}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900">
                                            {t.type === 'purchase' ? 'Cargo de Consumo' : (t.notes || 'Abono a Cuenta')}
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            {new Date(t.date).toLocaleDateString()} {new Date(t.date).toLocaleTimeString()}
                                        </p>
                                        {t.type === 'purchase' && t.items && (
                                            <p className="text-xs text-gray-400 mt-1">
                                                {t.items.map(i => `${i.quantity} ${i.name}`).join(', ')}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <span className={`font-bold ${t.type === 'purchase' ? 'text-red-600' : 'text-green-600'}`}>
                                    {t.type === 'purchase' ? '-' : '+'}${t.amount.toFixed(2)}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-400 text-center py-8">No hay movimientos registrados.</p>
                )}
            </Card>

            {/* Payment Modal Overlay */}
            {paymentModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl">
                        <h2 className="text-xl font-bold text-gray-900 mb-2">Registrar Pago</h2>
                        <p className="text-sm text-gray-500 mb-4">Abono a tu cuenta personal</p>

                        <form onSubmit={handleConfirmPayment} className="space-y-4">
                            <Select
                                label="Concepto de Pago"
                                value={paymentForm.concept}
                                onChange={e => setPaymentForm({ ...paymentForm, concept: e.target.value })}
                                options={[
                                    { value: 'Tienda/Cafetería', label: 'Tienda / Cafetería' },
                                    { value: 'Otro', label: 'Otro Concepto' }
                                ]}
                            />

                            <Input
                                type="number"
                                label="Monto a Pagar"
                                value={paymentForm.amount}
                                onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                step="any"
                                required
                            />

                            <Input
                                type="text"
                                label="Referencia o Nota (Opcional)"
                                placeholder="Ej. Pago semana 1, Transferencia..."
                                value={paymentForm.note}
                                onChange={e => setPaymentForm({ ...paymentForm, note: e.target.value })}
                            />

                            <div className="flex gap-3 mt-6">
                                <Button 
                                    type="button" 
                                    variant="outline" 
                                    className="flex-1"
                                    onClick={() => setPaymentModalOpen(false)}
                                >
                                    Cancelar
                                </Button>
                                <Button 
                                    type="submit" 
                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                >
                                    Confirmar Pago
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeacherDashboard;
