import React, { useRef, useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { Card, Button, Input } from '../components/ui';
import { Receipt, ArrowDownLeft, Download, AlertCircle, Save, Upload, HardDrive, FileJson, Users, Filter, Trash2 } from 'lucide-react';

const Reports = () => {
    const { state, restoreData, clearTransactionsAndDebts } = useAppStore();
    const [activeTab, setActiveTab] = useState('transactions'); // 'transactions' | 'debts' | 'system'
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [confirmClear, setConfirmClear] = useState(false);
    const [confirmClearPassword, setConfirmClearPassword] = useState('');
    const fileInputRef = useRef(null);

    const sortedTransactions = [...state.transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

    // Filter transactions by date range
    const filteredTransactions = sortedTransactions.filter(t => {
        if (!startDate && !endDate) return true;
        const txDate = new Date(t.date);
        txDate.setHours(0, 0, 0, 0);

        const start = startDate ? new Date(startDate + "T00:00:00") : null;
        const end = endDate ? new Date(endDate + "T23:59:59") : null;

        if (start && txDate < start) return false;
        if (end && txDate > end) return false;

        return true;
    });

    const totalSales = filteredTransactions
        .filter(t => t.type === 'purchase')
        .reduce((sum, t) => sum + t.amount, 0);

    const totalPayments = filteredTransactions
        .filter(t => t.type === 'payment')
        .reduce((sum, t) => sum + t.amount, 0);

    const debtors = state.users
        .filter(u => u.balance > 0)
        .sort((a, b) => b.balance - a.balance);

    const totalDebt = debtors.reduce((sum, u) => sum + u.balance, 0);

    // Filter families (parents) and attach their children's debt
    const families = state.systemUsers
        .filter(u => u.role === 'parent')
        .map(parent => {
            const children = state.users.filter(u => u.parentId === parent.id);
            const familyDebt = children.reduce((sum, child) => sum + (child.balance > 0 ? child.balance : 0), 0);
            return {
                ...parent,
                children,
                totalDebt: familyDebt
            };
        })
        .sort((a, b) => b.totalDebt - a.totalDebt);

    const getUserName = (userId) => {
        const user = state.users.find(u => u.id === userId);
        return user ? user.name : 'Usuario Eliminado';
    };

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

    const handleExportTransactions = () => {
        const headers = ["Fecha", "Usuario", "Tipo", "Artículos", "Monto"];
        const rows = filteredTransactions.map(t => [
            new Date(t.date).toLocaleString().replace(/,/g, ''),
            getUserName(t.userId),
            t.type === 'purchase' ? 'COMPRA' : 'PAGO',
            t.items ? t.items.map(i => `${i.quantity}x ${i.name}`).join(' | ') : '-',
            t.amount.toFixed(2)
        ]);
        downloadCSV([headers, ...rows], `transacciones_${new Date().toISOString().split('T')[0]}.csv`);
    };

    const handleExportDebts = () => {
        const headers = ["Matrícula", "Nombre", "Tipo", "Grado/Depto", "Deuda Total"];
        const rows = debtors.map(u => [
            u.matricula || '-',
            u.name,
            u.type === 'student' ? 'Alumno' : 'Maestro',
            u.grade || u.department || '-',
            u.balance.toFixed(2)
        ]);
        downloadCSV([headers, ...rows], `deudas_${new Date().toISOString().split('T')[0]}.csv`);
    };

    const handleExportFamilies = () => {
        const headers = ["ID Padre", "Nombre Padre", "Usuario", "Hijos", "Deuda Familiar Total"];
        const rows = families.map(f => [
            f.id,
            f.name,
            f.username,
            f.children.map(c => `${c.name} ($${c.balance.toFixed(2)})`).join(' | '),
            f.totalDebt.toFixed(2)
        ]);
        downloadCSV([headers, ...rows], `deuda_familiar_${new Date().toISOString().split('T')[0]}.csv`);
    };

    // --- Backup & Restore Logic ---
    const handleDownloadBackup = () => {
        const dataStr = JSON.stringify(state, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `faeats_respaldo_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleRestoreBackup = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const json = JSON.parse(e.target.result);
                // Basic validation
                if (Array.isArray(json.users) && Array.isArray(json.foodItems) && Array.isArray(json.transactions)) {
                    if (window.confirm("¿Estás seguro? Esto reemplazará toda la información actual con la del archivo de respaldo.")) {
                        restoreData(json);
                        alert("¡Respaldo restaurado con éxito!");
                    }
                } else {
                    alert("Error: El archivo no tiene el formato correcto de FAEats.");
                }
            } catch (error) {
                console.error(error);
                alert("Error al leer el archivo. Asegúrate de que sea un JSON válido.");
            }
        };
        reader.readAsText(file);
        // Reset input
        event.target.value = '';
    };

    const handleClearSystem = async () => {
        if (!confirmClear) {
            setConfirmClear(true);
            return;
        }
        
        const isAdminPassword = state.systemUsers.some(u => u.role === 'admin' && u.password === confirmClearPassword);
        if (!isAdminPassword) {
            alert("Contraseña de Administrador incorrecta.");
            setConfirmClearPassword('');
            setConfirmClear(false);
            return;
        }

        const success = await clearTransactionsAndDebts();
        if (success) {
            alert("Sistema limpiado con éxito. Todas las transacciones han sido borradas y las deudas están en $0.");
            setConfirmClearPassword('');
            setConfirmClear(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Reportes Financieros</h2>
                    <p className="text-gray-500">Resumen, exportación y respaldo de datos</p>
                </div>
                <div className="flex gap-2">
                    <Button variant={activeTab === 'transactions' ? 'primary' : 'ghost'} onClick={() => setActiveTab('transactions')}>
                        <Receipt size={18} /> Transacciones
                    </Button>
                    <Button variant={activeTab === 'debts' ? 'primary' : 'ghost'} onClick={() => setActiveTab('debts')}>
                        <AlertCircle size={18} /> Deudas
                    </Button>
                    <Button variant={activeTab === 'families' ? 'primary' : 'ghost'} onClick={() => setActiveTab('families')}>
                        <Users size={18} /> Familias
                    </Button>
                    <Button variant={activeTab === 'system' ? 'primary' : 'ghost'} onClick={() => setActiveTab('system')}>
                        <HardDrive size={18} /> Sistema
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                        <Receipt size={24} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Ventas Totales</p>
                        <h3 className="text-2xl font-bold text-gray-900">${totalSales.toFixed(2)}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                    <div className="p-3 bg-green-50 text-green-600 rounded-lg">
                        <ArrowDownLeft size={24} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Pagos Recibidos</p>
                        <h3 className="text-2xl font-bold text-gray-900">${totalPayments.toFixed(2)}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                    <div className="p-3 bg-red-50 text-red-600 rounded-lg">
                        <AlertCircle size={24} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Deuda Total Activa</p>
                        <h3 className="text-2xl font-bold text-gray-900">${totalDebt.toFixed(2)}</h3>
                    </div>
                </div>
            </div>

            {activeTab === 'transactions' && (
                <Card title="Historial de Transacciones" className="overflow-hidden">
                    <div className="flex flex-col md:flex-row justify-between items-center p-4 border-b border-gray-100 gap-4">
                        <div className="flex items-center gap-2 w-full md:w-auto">
                            <Filter size={18} className="text-gray-400" />
                            <Input 
                                type="date" 
                                value={startDate} 
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full md:w-auto text-sm"
                            />
                            <span className="text-gray-400">a</span>
                            <Input 
                                type="date" 
                                value={endDate} 
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full md:w-auto text-sm"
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
                        <Button onClick={handleExportTransactions} variant="outline" className="text-sm w-full md:w-auto">
                            <Download size={16} /> Exportar
                        </Button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                                <tr className="text-gray-500">
                                    <th className="px-6 py-3">Fecha</th>
                                    <th className="px-6 py-3">Usuario</th>
                                    <th className="px-6 py-3">Tipo</th>
                                    <th className="px-6 py-3">Artículos</th>
                                    <th className="px-6 py-3 text-right">Monto</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredTransactions.map(t => (
                                    <tr key={t.id} className="bg-white hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                                            {new Date(t.date).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-900">
                                            {getUserName(t.userId)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold
                          ${t.type === 'purchase' ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}
                        `}>
                                                {t.type === 'purchase' ? 'COMPRA' : 'PAGO'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-500">
                                            {t.items ? (
                                                <div className="flex flex-col gap-1">
                                                    {t.items.map((item, idx) => (
                                                        <span key={idx}>{item.quantity}x {item.name}</span>
                                                    ))}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className={`px-6 py-4 text-right font-bold ${t.type === 'purchase' ? 'text-red-500' : 'text-green-500'}`}>
                                            ${t.amount.toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                                {filteredTransactions.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-8 text-center text-gray-400">
                                            No hay transacciones registradas aún.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {activeTab === 'debts' && (
                <Card title="Reporte de Deudas" className="overflow-hidden">
                    <div className="flex justify-end p-4 border-b border-gray-100">
                        <Button onClick={handleExportDebts} variant="outline" className="text-sm">
                            <Download size={16} /> Exportar a Excel
                        </Button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                                <tr className="text-gray-500">
                                    <th className="px-6 py-3">Nombre</th>
                                    <th className="px-6 py-3">Tipo</th>
                                    <th className="px-6 py-3">Grado / Depto</th>
                                    <th className="px-6 py-3 text-right">Deuda Pendiente</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {debtors.map(u => (
                                    <tr key={u.id} className="bg-white hover:bg-gray-50">
                                        <td className="px-6 py-4 font-medium text-gray-900">
                                            {u.name}
                                        </td>
                                        <td className="px-6 py-4 text-gray-500">
                                            {u.type === 'student' ? 'Alumno' : 'Maestro'}
                                        </td>
                                        <td className="px-6 py-4 text-gray-500">
                                            {u.grade || u.department || '-'}
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-red-600">
                                            ${u.balance.toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                                {debtors.length === 0 && (
                                    <tr>
                                        <td colSpan="4" className="px-6 py-8 text-center text-green-500 font-medium">
                                            ¡Excelente! No hay usuarios con deuda pendiente.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {activeTab === 'families' && (
                <Card title="Reporte por Familias" className="overflow-hidden">
                    <div className="flex justify-end p-4 border-b border-gray-100">
                        <Button onClick={handleExportFamilies} variant="outline" className="text-sm">
                            <Download size={16} /> Exportar a Excel
                        </Button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                                <tr className="text-gray-500">
                                    <th className="px-6 py-3">Padre / Tutor</th>
                                    <th className="px-6 py-3">Hijos Vinculados</th>
                                    <th className="px-6 py-3">Detalle Hijos</th>
                                    <th className="px-6 py-3 text-right">Deuda Familiar Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {families.map(f => (
                                    <tr key={f.id} className="bg-white hover:bg-gray-50">
                                        <td className="px-6 py-4 font-medium text-gray-900">
                                            {f.name}
                                            <div className="text-xs text-gray-400">{f.username}</div>
                                        </td>
                                        <td className="px-6 py-4 text-gray-500">
                                            {f.children.length} hijos
                                        </td>
                                        <td className="px-6 py-4 text-gray-500">
                                            <div className="flex flex-col gap-1">
                                                {f.children.map(c => (
                                                    <div key={c.id} className="flex justify-between text-xs">
                                                        <span>{c.name}</span>
                                                        <span className={c.balance > 0 ? "text-red-500 font-bold" : "text-green-500"}>
                                                            ${c.balance.toFixed(2)}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </td>
                                        <td className={`px-6 py-4 text-right font-bold ${f.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                            ${f.totalDebt.toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                                {families.length === 0 && (
                                    <tr>
                                        <td colSpan="4" className="px-6 py-8 text-center text-gray-400">
                                            No hay familias registradas aún.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {activeTab === 'system' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card title="Copia de Seguridad (Backup)">
                        <div className="p-6 text-center space-y-4">
                            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Save size={32} />
                            </div>
                            <h3 className="text-lg font-bold">Descargar Respaldo</h3>
                            <p className="text-gray-500 text-sm">
                                Guarda una copia completa de todos los alumnos, alimentos, cuotas y transacciones en tu computadora.
                                Se recomienda hacer esto semanalmente.
                            </p>
                            <Button onClick={handleDownloadBackup} className="w-full flex items-center justify-center gap-2">
                                <Download size={18} /> Descargar Archivo .JSON
                            </Button>
                        </div>
                    </Card>

                    <Card title="Restaurar Sistema">
                        <div className="p-6 text-center space-y-4">
                            <div className="w-16 h-16 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Upload size={32} />
                            </div>
                            <h3 className="text-lg font-bold">Cargar Respaldo</h3>
                            <p className="text-gray-500 text-sm">
                                Recupera tu información desde un archivo de respaldo.
                                <br />
                                <span className="text-red-500 font-bold">¡CUIDADO!</span> Esto reemplazará toda la información actual.
                            </p>
                            <div className="relative">
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleRestoreBackup}
                                    accept=".json"
                                    className="hidden"
                                />
                                <Button
                                    variant="outline"
                                    className="w-full flex items-center justify-center gap-2 border-orange-200 text-orange-700 hover:bg-orange-50"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <FileJson size={18} /> Seleccionar Archivo
                                </Button>
                            </div>
                        </div>
                    </Card>

                    <Card title="Peligro: Limpiar Sistema Financiero">
                        <div className="p-6 text-center space-y-4">
                            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-100">
                                <Trash2 size={32} />
                            </div>
                            <h3 className="text-lg font-bold text-red-600">Borrado General</h3>
                            <p className="text-gray-500 text-sm">
                                Esto borrará <strong>TODO</strong> el historial de transacciones y pondrá en $0 las deudas de <strong>TODOS</strong> los alumnos. Los alumnos y platillos se mantendrán.
                                <br />
                                Uso exclusivo de fin de ciclo o reseteo total.
                            </p>
                            {confirmClear && (
                                <Input
                                    type="password"
                                    placeholder="Escribe password de Administrador"
                                    value={confirmClearPassword}
                                    onChange={(e) => setConfirmClearPassword(e.target.value)}
                                    className="mb-2 text-center border-red-300 focus:border-red-500 focus:ring-red-500"
                                />
                            )}
                            <Button 
                                onClick={handleClearSystem} 
                                className={`w-full flex items-center justify-center gap-2 border-0 transition-colors ${confirmClear ? 'bg-red-800 text-white font-bold' : 'bg-red-600 hover:bg-red-700 text-white'}`}
                            >
                                <Trash2 size={18} /> {confirmClear ? 'CONFIRMAR BORRADO MASIVO' : 'Borrar Historial y Deudas'}
                            </Button>
                            {confirmClear && (
                                <button onClick={() => { setConfirmClear(false); setConfirmClearPassword(''); }} className="mt-2 text-xs text-gray-500 hover:text-gray-700">
                                    Cancelar operación
                                </button>
                            )}
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default Reports;
