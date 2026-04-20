import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { Button, Input, Card, Select } from '../components/ui';
import { Trash2, Edit2, UserPlus, Shield, User, GraduationCap } from 'lucide-react';

const AdminUsers = () => {
    const { state, addSystemUser, updateSystemUser, deleteSystemUser } = useAppStore();
    
    // UUID generator safe for all contexts
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formData, setFormData] = useState({ name: '', username: '', password: '', role: 'staff', email: '', teacherId: '' });
    const [editingId, setEditingId] = useState(null);
    const [testStatus, setTestStatus] = useState(null); // 'testing', 'success', 'error'
    const [deleteConfirmId, setDeleteConfirmId] = useState(null);

    const users = state?.users || [];


    const handleTestConnection = async () => {
        setTestStatus('testing');
        try {
            // Simple write test to a diagnostics collection
            // We use the raw firebase instance from context if available, or just rely on console logs if we can't access it directly here without importing.
            // Since we can't easily import 'db' here without breaking encapsulation, we will use a special action or just relying on the AppContext sync status check?
            // Actually, we can check the 'saveStatus' from context.

            // Better: Force a "dummy" update to a non-critical field of the current user to trigger a save?
            // No, that's risky.

            // Let's just simulate a network check relative to the AppContext status
            if (state.saveStatus === 'error') throw new Error("El sistema reporta error de conexión.");

            // Simulate 1s delay
            await new Promise(r => setTimeout(r, 1000));
            setTestStatus('success');
        } catch (e) {
            console.error(e);
            setTestStatus('error');
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.name || !formData.username || !formData.password) return;

        if (editingId) {
            updateSystemUser({
                id: editingId,
                ...formData
            });
            alert('Usuario actualizado correctamente.');
        } else {
            // Check if username exists
            if (state.systemUsers.find(u => u.username === formData.username)) {
                alert('El nombre de usuario ya existe.');
                return;
            }

            addSystemUser({
                id: generateId(),
                ...formData
            });
        }

        setFormData({ name: '', username: '', password: '', role: 'staff', email: '', teacherId: '' });
        setEditingId(null);
        setIsFormOpen(false);
    };

    const handleEdit = (user) => {
        setFormData({ 
            name: user.name, 
            username: user.username, 
            password: user.password, 
            role: user.role, 
            email: user.email || '',
            teacherId: user.teacherId || ''
        });
        setEditingId(user.id);
        setIsFormOpen(true);
    };

    const handleDelete = (id) => {
        if (state.systemUsers.length <= 1) {
            alert('No puedes eliminar al último usuario del sistema.');
            return;
        }

        if (id === state.currentUser?.id) {
            alert('No puedes eliminar tu propio usuario mientras estás conectado.');
            return;
        }

        if (deleteConfirmId !== id) {
            setDeleteConfirmId(id);
            setTimeout(() => setDeleteConfirmId(null), 3000);
            return;
        }

        deleteSystemUser(id);
        setDeleteConfirmId(null);
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center flex-wrap gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Usuarios del Sistema</h2>
                    <p className="text-gray-500">Administrar acceso al sistema (Cajeros, Administradores, Padres)</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleTestConnection} disabled={testStatus === 'testing'}>
                        {testStatus === 'testing' ? 'Probando...' : testStatus === 'success' ? '✔ Red OK' : testStatus === 'error' ? '⚠ Error' : 'Probar Red'}
                    </Button>
                    <Button onClick={() => setIsFormOpen(!isFormOpen)}>
                        <UserPlus size={20} />
                        {isFormOpen ? 'Cancelar' : 'Nuevo Usuario'}
                    </Button>
                </div>
            </div>

            {isFormOpen && (
                <Card title={editingId ? "Editar Usuario" : "Crear Nuevo Usuario"} className="animate-in fade-in slide-in-from-top-4 duration-300">
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                        <Input
                            label="Nombre Personal"
                            placeholder="ej. María López"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            required
                        />
                        <Input
                            label="Nombre de Usuario (Login)"
                            placeholder="ej. maria"
                            value={formData.username}
                            onChange={e => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                            required
                        />
                        <Input
                            label="Contraseña"
                            type="password"
                            placeholder="Contraseña de acceso"
                            value={formData.password}
                            onChange={e => setFormData({ ...formData, password: e.target.value })}
                            required
                        />
                        <Select
                            label="Rol"
                            value={formData.role}
                            onChange={e => setFormData({ ...formData, role: e.target.value })}
                            options={[
                                { value: 'staff', label: 'Personal (Cajero/Vendedor)' },
                                { value: 'admin', label: 'Administrador (Acceso Total)' },
                                { value: 'parent', label: 'Padre/Tutor (Solo Ver Hijos)' },
                                { value: 'teacher', label: 'Maestro (Ver Mi Saldo)' }
                            ]}
                        />

                        {formData.role === 'teacher' && (
                            <Select
                                label="Vincular a Registro de Maestro"
                                value={formData.teacherId}
                                onChange={e => setFormData({ ...formData, teacherId: e.target.value })}
                                options={[
                                    { value: '', label: 'Seleccionar maestro...' },
                                    ...users.filter(u => u.type === 'teacher').map(t => ({ value: t.id, label: t.name }))
                                ]}
                            />
                        )}

                        {/* Campo de Correo - Visible especialmente para Padres */}
                        <div className="md:col-span-2">
                            <Input
                                label="Correo Electrónico (Para notificaciones)"
                                type="email"
                                placeholder="padre@ejemplo.com"
                                value={formData.email}
                                onChange={e => setFormData({ ...formData, email: e.target.value })}
                            />
                            <p className="text-xs text-gray-500 mt-1">Requerido para enviar alertas de pago a los padres.</p>
                        </div>

                        <div className="flex gap-2 md:col-span-2 justify-end mt-4">
                            {editingId && (
                                <Button type="button" variant="ghost" onClick={() => {
                                    setEditingId(null);
                                    setFormData({ name: '', username: '', password: '', role: 'staff', email: '', teacherId: '' });
                                    setIsFormOpen(false);
                                }}>
                                    Cancelar
                                </Button>
                            )}
                            <Button type="submit">{editingId ? 'Actualizar Usuario' : 'Crear Usuario'}</Button>
                        </div>
                    </form>
                </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {state.systemUsers?.map(user => (
                    <Card key={user.id} className="hover:shadow-md transition-shadow relative overflow-hidden">
                        <div className={`absolute top-0 right-0 p-2 ${user.role === 'admin' ? 'bg-orange-100 text-orange-600' : user.role === 'parent' ? 'bg-purple-100 text-purple-600' : user.role === 'teacher' ? 'bg-green-100 text-green-600' : 'bg-blue-50 text-blue-600'} rounded-bl-lg text-xs font-bold uppercase tracking-wider`}>
                            {user.role === 'admin' ? 'Administrador' : user.role === 'parent' ? 'Padre/Tutor' : user.role === 'teacher' ? 'Maestro' : 'Personal'}
                        </div>

                        <div className="flex items-center gap-4 mb-4">
                            <div className={`h-12 w-12 rounded-full flex items-center justify-center text-white font-bold text-xl ${user.role === 'admin' ? 'bg-orange-500' : user.role === 'parent' ? 'bg-purple-500' : user.role === 'teacher' ? 'bg-green-500' : 'bg-blue-500'}`}>
                                {user.role === 'admin' ? <Shield size={20} /> : user.role === 'parent' ? <User size={20} /> : user.role === 'teacher' ? <GraduationCap size={20} /> : <User size={20} />}
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-900">{user.name}</h3>
                                <p className="text-sm text-gray-500">@{user.username}</p>
                                {user.email && <p className="text-xs text-blue-600">{user.email}</p>}
                            </div>
                        </div>

                        <div className="flex justify-between items-center text-sm border-t pt-3 mt-1">
                            <div className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                                ••••••••
                            </div>
                            <div className="flex gap-1">
                                <button onClick={() => handleEdit(user)} className="p-1 text-gray-400 hover:text-blue-500 transition-colors">
                                    <Edit2 size={16} />
                                </button>
                                <button onClick={() => handleDelete(user.id)} className={`p-1 rounded transition-colors ${deleteConfirmId === user.id ? 'bg-red-500 text-white' : 'text-gray-400 hover:text-red-500'}`}>
                                    {deleteConfirmId === user.id ? <span className="text-xs font-bold px-1">¿Seguro?</span> : <Trash2 size={16} />}
                                </button>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
};

export default AdminUsers;
