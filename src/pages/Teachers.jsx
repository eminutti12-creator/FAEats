import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { Button, Input, Card } from '../components/ui';
import { Plus, Trash2, Search, Edit2 } from 'lucide-react';

const Teachers = () => {
    const { state, addUser, updateUser, deleteUser } = useAppStore();
    
    // UUID generator safe for all contexts
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formData, setFormData] = useState({ name: '', department: '' });
    const [editingId, setEditingId] = useState(null);
    const [filter, setFilter] = useState('');
    const [deleteConfirmId, setDeleteConfirmId] = useState(null);

    const teachers = state.users.filter(u => u.type === 'teacher');
    const filteredTeachers = teachers.filter(t =>
        t.name.toLowerCase().includes(filter.toLowerCase()) ||
        t.department?.toLowerCase().includes(filter.toLowerCase())
    );

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.name || !formData.department) return;

        if (editingId) {
            updateUser({
                id: editingId,
                name: formData.name,
                department: formData.department,
                type: 'teacher',
                balance: state.users.find(u => u.id === editingId)?.balance || 0,
                transactions: state.users.find(u => u.id === editingId)?.transactions || []
            });
            alert('Maestro actualizado correctamente.');
        } else {
            addUser({
                id: generateId(),
                name: formData.name,
                department: formData.department,
                type: 'teacher',
                balance: 0,
                transactions: []
            });
        }

        setFormData({ name: '', department: '' });
        setEditingId(null);
        setIsFormOpen(false);
    };

    const handleEdit = (teacher) => {
        setFormData({ name: teacher.name, department: teacher.department });
        setEditingId(teacher.id);
        setIsFormOpen(true);
    };

    const handleDelete = (id) => {
        const teacher = state.users.find(u => u.id === id);
        if (teacher && teacher.balance > 0) {
            alert('No se puede eliminar un maestro con adeudo pendiente.');
            return;
        }

        if (deleteConfirmId !== id) {
            setDeleteConfirmId(id);
            setTimeout(() => setDeleteConfirmId(null), 3000);
            return;
        }

        deleteUser(id);
        setDeleteConfirmId(null);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Maestros</h2>
                    <p className="text-gray-500">Administrar registro de maestros</p>
                </div>
                <Button onClick={() => setIsFormOpen(!isFormOpen)}>
                    <Plus size={20} />
                    {isFormOpen ? 'Cancelar' : 'Agregar Maestro'}
                </Button>
            </div>

            {isFormOpen && (
                <Card title={editingId ? "Editar Maestro" : "Registrar Nuevo Maestro"} className="animate-in fade-in slide-in-from-top-4 duration-300">
                    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-4 items-end">
                        <Input
                            label="Nombre Completo"
                            placeholder="ej. Sarah Connor"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            className="flex-1"
                            required
                        />
                        <Input
                            label="Departamento"
                            placeholder="ej. Ciencias"
                            value={formData.department}
                            onChange={e => setFormData({ ...formData, department: e.target.value })}
                            className="w-full sm:w-48"
                            required
                        />
                        <div className="flex gap-2">
                            <Button type="submit">{editingId ? 'Actualizar' : 'Guardar Maestro'}</Button>
                            {editingId && (
                                <Button variant="ghost" onClick={() => {
                                    setEditingId(null);
                                    setFormData({ name: '', department: '' });
                                    setIsFormOpen(false);
                                }}>
                                    Cancelar
                                </Button>
                            )}
                        </div>
                    </form>
                </Card>
            )}

            <div className="flex gap-2 items-center bg-white p-2 rounded-lg border border-gray-200">
                <Search className="text-gray-400 ml-2" size={20} />
                <input
                    type="text"
                    placeholder="Buscar maestros..."
                    className="flex-1 outline-none text-gray-700 placeholder-gray-400"
                    value={filter}
                    onChange={e => setFilter(e.target.value)}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTeachers.length > 0 ? (
                    filteredTeachers.map(teacher => (
                        <Card key={teacher.id} className="hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-start mb-2">
                                <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-bold">
                                    {teacher.name.charAt(0)}
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => handleEdit(teacher)} className="p-1 text-gray-400 hover:text-blue-500 transition-colors">
                                        <Edit2 size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(teacher.id)} className={`p-1 rounded transition-colors ${deleteConfirmId === teacher.id ? 'bg-red-500 text-white' : 'text-gray-400 hover:text-red-500'}`}>
                                        {deleteConfirmId === teacher.id ? <span className="text-xs font-bold px-1">¿Seguro?</span> : <Trash2 size={16} />}
                                    </button>
                                </div>
                            </div>
                            <h3 className="font-semibold text-lg text-gray-900">{teacher.name}</h3>
                            <p className="text-sm text-gray-500 mb-4">Depto: {teacher.department}</p>

                            <div className="flex justify-between items-center text-sm border-t pt-3 mt-1">
                                <span className="text-gray-500">Saldo:</span>
                                <span className={`font-medium ${teacher.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    ${teacher.balance.toFixed(2)}
                                </span>
                            </div>
                        </Card>
                    ))
                ) : (
                    <div className="col-span-full py-12 text-center text-gray-500">
                        No se encontraron maestros. ¡Agrega uno para comenzar!
                    </div>
                )}
            </div>
        </div>
    );
};

export default Teachers;
