import React from 'react';
import { useAppStore } from '../context/AppContext';
import { Card } from '../components/ui';
import { User, Receipt, CreditCard, DollarSign } from 'lucide-react';

const ParentDashboard = () => {
    const { state } = useAppStore();
    const { currentUser } = state;

    // Filter children linked to this parent
    const myChildren = state.users.filter(u => u.parentId === currentUser?.id);

    // Get transactions for these children
    const myTransactions = state.transactions
        .filter(t => myChildren.some(child => child.id === t.userId))
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    // Calculate totals
    const totalFamilyDebt = myChildren.reduce((sum, child) => sum + (child.balance > 0 ? child.balance : 0), 0);

    if (!currentUser || currentUser.role !== 'parent') {
        return <div className="p-10 text-center text-red-500">Acceso no autorizado.</div>;
    }

    return (
        <div className="space-y-6">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900">Hola, {currentUser.name}</h1>
                <p className="text-gray-500 mt-1">
                    Resumen de cuenta familiar
                </p>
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
            <h2 className="text-xl font-bold text-gray-800 mt-8 mb-4">Movimientos Recientes</h2>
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
                                                {t.type === 'purchase' ? 'Compra en Cafetería' : 'Abono a Cuenta'}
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
                    <p className="text-gray-400 text-center py-8">No hay movimientos registrados recientes.</p>
                )}
            </Card>
        </div>
    );
};

export default ParentDashboard;
