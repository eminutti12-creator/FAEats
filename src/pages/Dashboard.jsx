import React from 'react';
import { useAppStore } from '../context/AppContext';
import { Card } from '../components/ui';
import { Users, GraduationCap, UtensilsCrossed, AlertCircle } from 'lucide-react';

const Dashboard = () => {
    const { state } = useAppStore();

    const studentsCount = state.users.filter(u => u.type === 'student').length;
    const teachersCount = state.users.filter(u => u.type === 'teacher').length;
    const totalDebt = state.users.reduce((sum, u) => sum + (u.balance > 0 ? u.balance : 0), 0);

    const recentTransactions = [...state.transactions]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

    const getUserName = (userId) => {
        const user = state.users.find(u => u.id === userId);
        return user ? user.name : 'Unknown User';
    };

    return (
        <div className="space-y-6">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Bienvenido</h1>
                <p className="text-gray-500 mt-1">Aquí está lo que sucede en FAEats hoy.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                            <GraduationCap size={20} />
                        </div>
                        <span className="text-xs font-semibold bg-gray-100 px-2 py-1 rounded text-gray-600">Total</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-1">{studentsCount}</h3>
                    <p className="text-sm text-gray-500">Alumnos Activos</p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                            <Users size={20} />
                        </div>
                        <span className="text-xs font-semibold bg-gray-100 px-2 py-1 rounded text-gray-600">Total</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-1">{teachersCount}</h3>
                    <p className="text-sm text-gray-500">Maestros Activos</p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
                            <UtensilsCrossed size={20} />
                        </div>
                        <span className="text-xs font-semibold bg-gray-100 px-2 py-1 rounded text-gray-600">Menú</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-1">{state.foodItems.length}</h3>
                    <p className="text-sm text-gray-500">Items de Comida</p>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-red-50 text-red-600 rounded-lg">
                            <AlertCircle size={20} />
                        </div>
                        <span className="text-xs font-semibold bg-red-100 px-2 py-1 rounded text-red-600">Pendiente</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-1">${totalDebt.toFixed(2)}</h3>
                    <p className="text-sm text-gray-500">Deuda Total</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card title="Actividad Reciente">
                    {recentTransactions.length > 0 ? (
                        <div className="space-y-4">
                            {recentTransactions.map(t => (
                                <div key={t.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-2 h-2 rounded-full ${t.type === 'purchase' ? 'bg-orange-500' : 'bg-green-500'}`} />
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">{getUserName(t.userId)}</p>
                                            <p className="text-xs text-gray-500">{new Date(t.date).toLocaleTimeString()}</p>
                                        </div>
                                    </div>
                                    <span className={`font-bold text-sm ${t.type === 'purchase' ? 'text-red-500' : 'text-green-500'}`}>
                                        ${t.amount.toFixed(2)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-400 text-center py-8">No hay actividad reciente.</p>
                    )}
                </Card>

                <Card title="Mayores Deudores">
                    <div className="space-y-4">
                        {state.users
                            .filter(u => u.balance > 0)
                            .sort((a, b) => b.balance - a.balance)
                            .slice(0, 5)
                            .map(u => (
                                <div key={u.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">{u.name}</p>
                                        <p className="text-xs text-gray-500 capitalize">{u.type === 'student' ? 'Estudiante' : 'Maestro'}</p>
                                    </div>
                                    <span className="font-bold text-sm text-red-600">${u.balance.toFixed(2)}</span>
                                </div>
                            ))
                        }
                        {state.users.filter(u => u.balance > 0).length === 0 && (
                            <p className="text-gray-400 text-center py-8">¡No hay deudas actuales!</p>
                        )}
                    </div>
                </Card>
            </div>

            {/* Alertas de Cobranza (15+ días sin abono) */}
            <div className="grid grid-cols-1 gap-6">
                <Card title="Alertas de Cobranza (Más de 15 días sin pago)">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                                <tr>
                                    <th className="px-4 py-2">Alumno</th>
                                    <th className="px-4 py-2">Deuda</th>
                                    <th className="px-4 py-2">Último Abono</th>
                                    <th className="px-4 py-2">Días sin pagar</th>
                                    <th className="px-4 py-2">Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(() => {
                                    const today = new Date();
                                    const lateStudents = state.users.filter(u => {
                                        if (u.type !== 'student' || u.balance <= 0) return false;

                                        // Find last PAYMENT transaction
                                        const payments = state.transactions
                                            .filter(t => t.userId === u.id && t.type === 'payment')
                                            .sort((a, b) => new Date(b.date) - new Date(a.date));

                                        const lastPaymentDate = payments.length > 0 ? new Date(payments[0].date) : null;

                                        // If never paid, assume late if balance > 0 (created date would be better, but assuming always late for now)
                                        if (!lastPaymentDate) return true;

                                        // Calculate days diff
                                        const diffTime = Math.abs(today - lastPaymentDate);
                                        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                                        return diffDays > 15;
                                    }).map(u => {
                                        const payments = state.transactions
                                            .filter(t => t.userId === u.id && t.type === 'payment')
                                            .sort((a, b) => new Date(b.date) - new Date(a.date));
                                        const lastPaymentDate = payments.length > 0 ? new Date(payments[0].date) : null;
                                        const diffDays = lastPaymentDate ? Math.ceil(Math.abs(today - lastPaymentDate) / (1000 * 60 * 60 * 24)) : 'Nunca';

                                        // Find Parent Email
                                        const parent = u.parentId ? state.systemUsers.find(sy => sy.id === u.parentId) : null;
                                        const parentEmail = parent?.email;

                                        return { ...u, lastPaymentDate, diffDays, parentEmail, parentName: parent?.name };
                                    });

                                    if (lateStudents.length === 0) {
                                        return (
                                            <tr>
                                                <td colSpan="5" className="px-4 py-8 text-center text-gray-500">
                                                    ¡Excelente! No hay alumnos con retrasos mayores a 15 días.
                                                </td>
                                            </tr>
                                        );
                                    }

                                    return lateStudents.map(student => (
                                        <tr key={student.id} className="bg-white border-b hover:bg-gray-50">
                                            <td className="px-4 py-3 font-medium text-gray-900">
                                                {student.name}
                                                {student.parentName && <div className="text-xs text-gray-500">Tutor: {student.parentName}</div>}
                                            </td>
                                            <td className="px-4 py-3 text-red-600 font-bold">${student.balance.toFixed(2)}</td>
                                            <td className="px-4 py-3 text-gray-500">
                                                {student.lastPaymentDate ? student.lastPaymentDate.toLocaleDateString() : 'Nunca'}
                                            </td>
                                            <td className="px-4 py-3 text-orange-600 font-bold">
                                                {student.diffDays} días
                                            </td>
                                            <td className="px-4 py-3">
                                                {student.parentEmail ? (
                                                    <a
                                                        href={`mailto:${student.parentEmail}?subject=Recordatorio de Pago - ${student.name}&body=Estimado ${student.parentName || 'Padre de Familia'},%0D%0A%0D%0ALe informamos que el alumno ${student.name} presenta un saldo pendiente de $${student.balance.toFixed(2)} y han pasado más de 15 días desde el último abono.%0D%0A%0D%0APor favor, póngase al corriente lo antes posible.%0D%0A%0D%0AAtentamente,%0D%0ADirección Escolar.`}
                                                        className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                                    >
                                                        Enviar Correo
                                                    </a>
                                                ) : (
                                                    <span className="text-xs text-gray-400 italic">Sin correo registrado</span>
                                                )}
                                            </td>
                                        </tr>
                                    ));
                                })()}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default Dashboard;
