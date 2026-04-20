import React, { useState } from 'react';
import { useAppStore } from '../context/AppContext';
import { Button, Input, Card, Select } from '../components/ui';
import { Plus, Trash2, Edit2, Search } from 'lucide-react';

const Students = () => {
    const { state, addUser, updateUser, deleteUser } = useAppStore();

    // UUID generator safe for all contexts
    const generateId = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    };

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formData, setFormData] = useState({ name: '', grade: '', matricula: '', parentId: '' });
    const [editingId, setEditingId] = useState(null);
    const [filter, setFilter] = useState('');
    const [deleteConfirmId, setDeleteConfirmId] = useState(null);

    const students = state.users.filter(u => u.type === 'student');
    const parents = state.systemUsers.filter(u => u.role === 'parent').map(p => ({ value: p.id, label: p.name }));

    const filteredStudents = students.filter(s =>
        s.name.toLowerCase().includes(filter.toLowerCase()) ||
        s.grade?.toLowerCase().includes(filter.toLowerCase()) ||
        s.matricula?.toLowerCase().includes(filter.toLowerCase())
    );

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.name || !formData.grade || !formData.matricula) {
            alert('Por favor completa todos los campos, incluyendo la matrícula.');
            return;
        }

        // Check for duplicate matricula? (Optional but good)
        const duplicate = students.find(s => s.matricula === formData.matricula && s.id !== editingId);
        if (duplicate) {
            alert('Error: Ya existe un alumno con esa matrícula.');
            return;
        }

        if (editingId) {
            const existingUser = state.users.find(u => u.id === editingId);
            updateUser({
                ...existingUser,
                name: formData.name,
                grade: formData.grade,
                matricula: formData.matricula,
                parentId: formData.parentId || null
            });
            alert('Alumno actualizado correctamente.');
        } else {
            addUser({
                id: generateId(),
                name: formData.name,
                grade: formData.grade,
                matricula: formData.matricula,
                parentId: formData.parentId || null,
                type: 'student',
                balance: 0,
                transactions: []
            });
        }

        setFormData({ name: '', grade: '', matricula: '', parentId: '' });
        setEditingId(null);
        setIsFormOpen(false);
    };

    const handleEdit = (student) => {
        setFormData({
            name: student.name,
            grade: student.grade,
            matricula: student.matricula || '',
            parentId: student.parentId || ''
        });
        setEditingId(student.id);
        setIsFormOpen(true);
    };

    const handleDelete = (id) => {
        const student = state.users.find(u => u.id === id);
        if (student && student.balance > 0) {
            alert('No se puede eliminar un alumno con adeudo pendiente.');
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
                    <h2 className="text-2xl font-bold text-gray-900">Alumnos</h2>
                    <p className="text-gray-500">Administrar registro de alumnos</p>
                </div>
                <Button onClick={() => setIsFormOpen(!isFormOpen)}>
                    <Plus size={20} />
                    {isFormOpen ? 'Cancelar' : 'Agregar Alumno'}
                </Button>
            </div>

            {isFormOpen && (
                <Card title={editingId ? "Editar Alumno" : "Registrar Nuevo Alumno"} className="animate-in fade-in slide-in-from-top-4 duration-300">
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <Input
                            label="Nombre Completo"
                            placeholder="ej. Juan Pérez"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            className="md:col-span-2"
                            required
                        />
                        <Input
                            label="Matrícula"
                            placeholder="ej. 2024-001"
                            value={formData.matricula}
                            onChange={e => setFormData({ ...formData, matricula: e.target.value })}
                            required
                        />
                        <Input
                            label="Grado/Grupo"
                            placeholder="ej. 10-A"
                            value={formData.grade}
                            onChange={e => setFormData({ ...formData, grade: e.target.value })}
                            required
                        />
                        <Select
                            label="Padre/Tutor Asignado"
                            value={formData.parentId}
                            onChange={e => setFormData({ ...formData, parentId: e.target.value })}
                            options={[
                                { value: '', label: 'Sin Asignar' },
                                ...parents
                            ]}
                        />
                        <div className="flex gap-2 md:col-span-4 justify-end mt-2">
                            {editingId && (
                                <Button type="button" variant="ghost" onClick={() => {
                                    setEditingId(null);
                                    setFormData({ name: '', grade: '', matricula: '', parentId: '' });
                                    setIsFormOpen(false);
                                }}>
                                    Cancelar
                                </Button>
                            )}
                            <Button type="submit">{editingId ? 'Actualizar' : 'Guardar Alumno'}</Button>
                        </div>
                    </form>
                </Card>
            )}

            <div className="flex gap-2 items-center bg-white p-2 rounded-lg border border-gray-200">
                <Search className="text-gray-400 ml-2" size={20} />
                <input
                    type="text"
                    placeholder="Buscar por nombre, grado o matrícula..."
                    className="flex-1 outline-none text-gray-700 placeholder-gray-400"
                    value={filter}
                    onChange={e => setFilter(e.target.value)}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredStudents.length > 0 ? (
                    filteredStudents.map(student => (
                        <Card key={student.id} className="hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-start mb-2">
                                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                                    {student.name.charAt(0)}
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => handleEdit(student)} className="p-1 text-gray-400 hover:text-blue-500 transition-colors">
                                        <Edit2 size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(student.id)} className={`p-1 rounded transition-colors ${deleteConfirmId === student.id ? 'bg-red-500 text-white' : 'text-gray-400 hover:text-red-500'}`}>
                                        {deleteConfirmId === student.id ? <span className="text-xs font-bold px-1">¿Seguro?</span> : <Trash2 size={16} />}
                                    </button>
                                </div>
                            </div>
                            <h3 className="font-semibold text-lg text-gray-900">{student.name}</h3>
                            <div className="flex justify-between text-sm text-gray-500 mb-2">
                                <span>Matrícula: {student.matricula || 'N/A'}</span>
                                <span>Grado: {student.grade}</span>
                            </div>

                            <div className="flex justify-between items-center text-sm border-t pt-3 mt-1">
                                <span className="text-gray-500">Saldo:</span>
                                <span className={`font-medium ${student.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    ${Number(student.balance || 0).toFixed(2)}
                                </span>
                            </div>
                        </Card>
                    ))
                ) : (
                    <div className="col-span-full py-12 text-center text-gray-500">
                        No se encontraron alumnos. ¡Agrega uno para comenzar!
                    </div>
                )}
            </div>
        </div>
    );
};

export default Students;
