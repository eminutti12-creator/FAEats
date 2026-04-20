import React from 'react';
import { useAppStore } from '../context/AppContext';
import { Card, Button, Input, Select } from '../components/ui';
import { User, Receipt, CreditCard, DollarSign, Download, Filter, CheckCircle, ShoppingCart, Wallet as WalletIcon, Upload, Image as ImageIcon, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { initMercadoPago, Wallet } from '@mercadopago/sdk-react';
import { storage } from '../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// Initialize Mercado Pago with your Public Key
if (import.meta.env.VITE_MP_PUBLIC_KEY) {
    initMercadoPago(import.meta.env.VITE_MP_PUBLIC_KEY);
} else {
    console.warn("Mercado Pago Public Key not found in Environment Variables.");
}

const ParentDashboard = () => {
    const { state, addTransaction } = useAppStore();
    const { currentUser } = state;
    const navigate = useNavigate();
    const location = useLocation();

    // Mercado Pago State
    const [preferenceId, setPreferenceId] = React.useState(null);
    const [isMPLoading, setIsMPLoading] = React.useState(false);

    // Handle Payment Results from Redirect
    React.useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        const paymentStatus = queryParams.get('payment');
        
        if (paymentStatus === 'success') {
            alert('¡Pago completado con éxito a través de Mercado Pago!');
        } else if (paymentStatus === 'failure') {
            alert('El pago no pudo completarse. Por favor, intenta de nuevo.');
        }
    }, [location.search]);

    // Filter children linked to this parent
    const myChildren = state.users.filter(u => u.parentId === currentUser?.id);

    const [startDate, setStartDate] = React.useState('');
    const [endDate, setEndDate] = React.useState('');
    const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
    const [selectedChildForPayment, setSelectedChildForPayment] = React.useState(null);
    const [paymentForm, setPaymentForm] = React.useState({ concept: 'Mensualidad', amount: '', note: '' });

    // Upload Proof State
    const [uploadModalOpen, setUploadModalOpen] = React.useState(false);
    const [selectedChildForUpload, setSelectedChildForUpload] = React.useState(null);
    const [uploadFile, setUploadFile] = React.useState(null);
    const [uploadForm, setUploadForm] = React.useState({ concept: 'Mensualidad', amount: '' });
    const [isUploading, setIsUploading] = React.useState(false);
    const [uploadPreview, setUploadPreview] = React.useState(null);

    // UUID generator safe for HTTP/older browsers
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    // Get transactions for these children
    const myTransactions = state.transactions
        .filter(t => myChildren.some(child => child.id === t.userId))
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

    // Calculate totals
    const totalFamilyDebt = myChildren.reduce((sum, child) => sum + (child.balance > 0 ? child.balance : 0), 0);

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

    const handleExportFamilyReport = () => {
        const headers = ["Fecha", "Hijo/a", "Tipo", "Detalle", "Monto"];
        const rows = myTransactions.map(t => {
            const childName = myChildren.find(c => c.id === t.userId)?.name || 'Desconocido';
            const detail = t.items ? t.items.map(i => `${i.quantity}x ${i.name}`).join(' | ') : 'Pago a cuenta';
            return [
                new Date(t.date).toLocaleString().replace(/,/g, ''),
                childName,
                t.type === 'purchase' ? 'CARGO' : 'PAGO',
                detail,
                t.amount.toFixed(2)
            ];
        });

        downloadCSV([headers, ...rows], `reporte_familiar_${currentUser?.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    };

    const openPaymentModal = (child) => {
        setSelectedChildForPayment(child);
        setPaymentForm({ concept: 'Mensualidad', amount: child.balance, note: '' });
        setPaymentModalOpen(true);
        setPreferenceId(null); // Reset MP preference
    };

    const handleMercadoPagoPayment = async () => {
        if (!selectedChildForPayment || !paymentForm.amount) return;
        setIsMPLoading(true);

        try {
            const response = await fetch('/api/create-preference', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: [{
                        name: `Pago: ${paymentForm.concept} - ${selectedChildForPayment.name}`,
                        quantity: 1,
                        cost: parseFloat(paymentForm.amount)
                    }],
                    external_reference: selectedChildForPayment.id,
                    payer: {
                        name: currentUser?.name,
                        email: currentUser?.email // if available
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
            setIsMPLoading(false);
        }
    };

    const handleConfirmPayment = (e) => {
        e.preventDefault();
        if (!selectedChildForPayment || !paymentForm.amount) return;

        const amountNum = parseFloat(paymentForm.amount);
        if (isNaN(amountNum) || amountNum <= 0) {
            alert("Agrega un monto válido.");
            return;
        }

        const noteString = `Pago: ${paymentForm.concept}` + (paymentForm.note ? ` - Ref: ${paymentForm.note}` : '');

        addTransaction({
            id: generateId(),
            userId: selectedChildForPayment.id,
            date: new Date().toISOString(),
            type: 'payment',
            amount: amountNum,
            operator: currentUser.name,
            notes: noteString
        });

        setPaymentModalOpen(false);
        setSelectedChildForPayment(null);
        alert(`¡Pago de ${selectedChildForPayment.name} registrado con éxito!`);
    };

    const openUploadModal = (child) => {
        setSelectedChildForUpload(child);
        setUploadForm({ concept: 'Mensualidad', amount: child.balance || '' });
        setUploadModalOpen(true);
        setUploadFile(null);
        setUploadPreview(null);
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setUploadFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setUploadPreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleUploadProof = async (e) => {
        e.preventDefault();
        if (!selectedChildForUpload || !uploadFile || !uploadForm.amount) return;

        setIsUploading(true);
        try {
            const fileName = `proofs/${generateId()}_${uploadFile.name}`;
            const storageRef = ref(storage, fileName);
            
            // 1. Upload to Firebase Storage
            const snapshot = await uploadBytes(storageRef, uploadFile);
            const downloadURL = await getDownloadURL(snapshot.ref);

            // 2. Create pending payment record
            const { addPendingPayment } = useAppStore.getState ? useAppStore.getState() : {}; 
            // Wait, the hook above already provides everything.
            
            await state.addPendingPayment({
                id: generateId(),
                userId: currentUser.id,
                studentId: selectedChildForUpload.id,
                studentName: selectedChildForUpload.name,
                amount: parseFloat(uploadForm.amount),
                concept: uploadForm.concept,
                date: new Date().toISOString(),
                imageUrl: downloadURL,
                status: 'pending',
                createdAt: new Date().toISOString()
            });

            setUploadModalOpen(false);
            alert("¡Comprobante enviado con éxito! El administrador lo validará pronto.");
        } catch (error) {
            console.error("Upload Error:", error);
            alert("Error al subir comprobante: " + error.message);
        } finally {
            setIsUploading(false);
        }
    };

    // --- Auth Check ---
    if (!currentUser || currentUser.role !== 'parent') {
        return <div className="p-10 text-center text-red-500">Acceso no autorizado.</div>;
    }

    return (
        <div className="space-y-6">
            <div className="mb-6 flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Hola, {currentUser.name}</h1>
                    <p className="text-gray-500 mt-1">
                        Resumen de cuenta familiar
                    </p>
                </div>
                <Button variant="outline" onClick={handleExportFamilyReport} className="flex items-center gap-2">
                    <Download size={18} /> Exportar Reporte
                </Button>
            </div>

            {/* Family Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-xl shadow-lg text-white">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-white/20 rounded-lg">
                            <User size={24} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold bg-white/20 px-2 py-1 rounded text-white">Hijos</span>
                    </div>
                    <h3 className="text-3xl font-bold mb-1">{myChildren.length}</h3>
                    <p className="text-blue-100 text-sm">Alumnos vinculados</p>
                </div>

                <div className={`p-6 rounded-xl shadow-lg text-white ${totalFamilyDebt > 0 ? 'bg-gradient-to-br from-red-500 to-red-600' : 'bg-gradient-to-br from-green-500 to-green-600'}`}>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-white/20 rounded-lg">
                            <DollarSign size={24} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold bg-white/20 px-2 py-1 rounded text-white">Total</span>
                    </div>
                    <h3 className="text-3xl font-bold mb-1">${totalFamilyDebt.toFixed(2)}</h3>
                    <p className="text-white/80 text-sm">{totalFamilyDebt > 0 ? 'Deuda Familiar Total' : 'Al corriente'}</p>
                </div>
            </div>

            {/* Individual Children Cards */}
            <h2 className="text-xl font-bold text-gray-800 mt-8 mb-4">Mis Hijos</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myChildren.length > 0 ? (
                    myChildren.map(child => (
                        <Card key={child.id} className="relative overflow-hidden border-t-4 border-t-orange-500">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">{child.name}</h3>
                                    <p className="text-sm text-gray-500">{child.grade} • Mat: {child.matricula || 'N/A'}</p>
                                </div>
                                <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-white ${child.balance > 0 ? 'bg-red-500' : 'bg-green-500'}`}>
                                    {child.name.charAt(0)}
                                </div>
                            </div>

                            <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                                <span className="text-gray-500 text-sm">Estado de Cuenta:</span>
                                <span className={`text-lg font-bold ${child.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    {child.balance > 0 ? `Debes $${child.balance.toFixed(2)}` : 'Sin Adeudo'}
                                </span>
                            </div>

                            {child.balance > 0 && (
                                <div className="mt-4 grid grid-cols-2 gap-2">
                                    <Button 
                                        onClick={() => openPaymentModal(child)} 
                                        className="flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                                    >
                                        <CheckCircle size={18} className="mr-2" />
                                        Pago
                                    </Button>
                                    <Button 
                                        variant="outline"
                                        onClick={() => openUploadModal(child)} 
                                        className="flex items-center justify-center border-orange-200 text-orange-700 hover:bg-orange-50 transition-colors"
                                    >
                                        <Upload size={18} className="mr-2" />
                                        Subir Ticket
                                    </Button>
                                </div>
                            )}

                            <div className="mt-2">
                                <Button 
                                    variant="outline"
                                    onClick={() => navigate('/pos')} 
                                    className="w-full flex items-center justify-center text-blue-600 border-blue-200 hover:bg-blue-50"
                                >
                                    <ShoppingCart size={18} className="mr-2" />
                                    Asignar Comida
                                </Button>
                            </div>
                        </Card>
                    ))
                ) : (
                    <div className="col-span-full bg-white p-8 rounded-xl shadow-sm border border-dashed border-gray-300 text-center">
                        <p className="text-gray-500">No tienes alumnos vinculados a tu cuenta.</p>
                        <p className="text-sm text-gray-400 mt-2">Contacta a la administración escolar.</p>
                    </div>
                )}
            </div>

            {/* Recent Transactions */}
            <div className="flex flex-col md:flex-row justify-between items-center mt-8 mb-4 gap-4">
                <h2 className="text-xl font-bold text-gray-800">Movimientos</h2>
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
                    {(startDate || endDate) && (
                        <button 
                            onClick={() => { setStartDate(''); setEndDate(''); }}
                            className="text-sm text-red-500 hover:text-red-700 ml-2 whitespace-nowrap"
                        >
                            Limpiar
                        </button>
                    )}
                </div>
            </div>
            <Card>
                {myTransactions.length > 0 ? (
                    <div className="divide-y divide-gray-100">
                        {myTransactions.map(t => {
                            const childName = myChildren.find(c => c.id === t.userId)?.name || 'Desconocido';
                            return (
                                <div key={t.id} className="py-4 flex items-center justify-between hover:bg-gray-50 px-2 rounded transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className={`p-2 rounded-full ${t.type === 'purchase' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'}`}>
                                            {t.type === 'purchase' ? <CreditCard size={20} /> : <Receipt size={20} />}
                                        </div>
                                        <div>
                                            <p className="font-semibold text-gray-900">
                                                {t.type === 'purchase' ? 'Cargo a Cuenta' : (t.notes || 'Abono a Cuenta')}
                                            </p>
                                            <p className="text-sm text-gray-500">
                                                {childName} • {new Date(t.date).toLocaleDateString()} {new Date(t.date).toLocaleTimeString()}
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
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-gray-400 text-center py-8">No hay movimientos registrados en este rango.</p>
                )}
            </Card>
            {/* Upload Proof Modal */}
            {uploadModalOpen && selectedChildForUpload && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">Subir Comprobante</h2>
                                <p className="text-sm text-gray-500">Alumno: {selectedChildForUpload.name}</p>
                            </div>
                            <button onClick={() => setUploadModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleUploadProof} className="space-y-4">
                            <Select
                                label="Concepto del Pago"
                                value={uploadForm.concept}
                                onChange={e => setUploadForm({ ...uploadForm, concept: e.target.value })}
                                options={[
                                    { value: 'Mensualidad', label: 'Mensualidad' },
                                    { value: 'Inscripción', label: 'Inscripción' },
                                    { value: 'Tienda/Cafetería', label: 'Tienda / Cafetería' },
                                    { value: 'Otro', label: 'Otro Concepto' }
                                ]}
                            />

                            <Input
                                type="number"
                                label="Monto Reportado"
                                value={uploadForm.amount}
                                onChange={e => setUploadForm({ ...uploadForm, amount: e.target.value })}
                                required
                            />

                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-gray-700 font-outfit uppercase tracking-wider">
                                    Imagen del Comprobante
                                </label>
                                <div 
                                    className={`relative border-2 border-dashed rounded-xl p-4 transition-all flex flex-col items-center justify-center gap-2 ${uploadPreview ? 'border-blue-300 bg-blue-50' : 'border-gray-300 bg-gray-50 hover:bg-gray-100'}`}
                                >
                                    {uploadPreview ? (
                                        <div className="relative w-full aspect-video">
                                            <img src={uploadPreview} alt="Preview" className="w-full h-full object-contain rounded-lg" />
                                            <button 
                                                type="button"
                                                onClick={() => { setUploadFile(null); setUploadPreview(null); }}
                                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <ImageIcon size={48} className="text-gray-300" />
                                            <p className="text-xs text-gray-500 text-center">Haz clic para seleccionar o arrastra una foto del ticket</p>
                                        </>
                                    )}
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        onChange={handleFileChange}
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                        required={!uploadPreview}
                                    />
                                </div>
                            </div>

                            <Button 
                                type="submit" 
                                className="w-full bg-orange-600 hover:bg-orange-700 text-white py-3 mt-6"
                                disabled={isUploading || !uploadFile}
                            >
                                {isUploading ? 'Subiendo archivo...' : 'Enviar para Validación'}
                            </Button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ParentDashboard;
