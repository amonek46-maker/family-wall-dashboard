'use client';

import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  useChores,
  useToggleChore,
  useAddChore,
  useReassignChore,
  useDeleteChore,
  useChoreTemplates,
  useAddChoreTemplate,
} from '@/hooks/useDashboardData';
import { TouchKeyboard } from './TouchKeyboard';
import { CheckCircle2, Circle, GripVertical, Plus, Trash2 } from 'lucide-react';

const COLUMNS = [
  { id: 'Kids', title: 'Kids', headerBg: 'bg-sky-100 text-sky-900 border-sky-200' },
  { id: 'Parents', title: 'Parents', headerBg: 'bg-amber-100 text-amber-900 border-amber-200' },
  { id: 'Everyone', title: 'Everyone', headerBg: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
];

function DraggableTemplate({ template, disabled }: { template: any; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `template-${template.id}`,
    data: { type: 'template', title: template.title },
    disabled,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`flex items-center gap-3 bg-[#FAF8F5] border border-stone-200 p-3.5 rounded-2xl shadow-2xs touch-none ${
        isDragging ? 'opacity-80 ring-2 ring-[#81B29A] shadow-lg' : ''
      } ${disabled ? 'opacity-60' : 'cursor-grab active:cursor-grabbing hover:border-[#81B29A]'}`}
    >
      <GripVertical className="w-5 h-5 text-stone-400 shrink-0" />
      <span className="text-lg font-semibold text-stone-700 leading-snug">{template.title}</span>
    </div>
  );
}

function DraggableChoreCard({
  chore,
  isLocked,
  onToggle,
  onDelete,
}: {
  chore: any;
  isLocked: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `chore-${chore.id}`,
    data: { type: 'chore', id: chore.id, assignee: chore.assignee },
    disabled: isLocked,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 bg-[#FAF8F5] border border-stone-200/80 p-3.5 rounded-2xl transition ${
        isDragging ? 'opacity-85 ring-2 ring-[#E07A5F] shadow-lg' : ''
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {!isLocked && (
          <div {...listeners} {...attributes} className="p-1 text-stone-400 cursor-grab touch-none">
            <GripVertical className="w-5 h-5" />
          </div>
        )}
        <button type="button" onClick={onToggle} className="flex items-center gap-3 text-left flex-1 min-w-0">
          {chore.completed ? (
            <CheckCircle2 className="w-7 h-7 text-[#81B29A] shrink-0" />
          ) : (
            <Circle className="w-7 h-7 text-stone-300 shrink-0" />
          )}
          <span
  className={`text-base font-semibold leading-snug break-words ${
    chore.completed ? 'line-through text-stone-400' : 'text-stone-800'
  }`}
>
  {chore.title}
</span>

        </button>
      </div>

      {!isLocked && (
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 text-stone-400 hover:text-rose-500 rounded-xl"
          title="Remove chore"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function AssigneeColumn({
  col,
  chores,
  isLocked,
  onToggle,
  onDelete,
}: {
  col: { id: string; title: string; headerBg: string };
  chores: any[];
  isLocked: boolean;
  onToggle: (id: string, completed: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: col.id });

  return (
    <div
      ref={setNodeRef}
      className={`bg-white rounded-3xl p-4 border flex flex-col gap-3 min-h-[420px] transition ${
        isOver ? 'border-[#81B29A] ring-4 ring-[#81B29A]/20 bg-emerald-50/20' : 'border-stone-200/80 shadow-xs'
      }`}
    >
      <div className={`px-4 py-2.5 rounded-2xl border font-extrabold text-lg flex justify-between items-center ${col.headerBg}`}>
        <span>{col.title}</span>
        <span className="text-sm opacity-80">{chores.length}</span>
      </div>

      <div className="flex flex-col gap-2.5 flex-1">
        {chores.length === 0 ? (
          <div className="flex-1 flex items-center justify-center border-2 border-dashed border-stone-200 rounded-2xl p-4 text-center text-stone-400 text-sm font-medium">
            {isLocked ? 'No chores assigned' : `Drag chore here for ${col.title}`}
          </div>
        ) : (
          chores.map((chore) => (
            <DraggableChoreCard
              key={chore.id}
              chore={chore}
              isLocked={isLocked}
              onToggle={() => onToggle(chore.id, !chore.completed)}
              onDelete={() => onDelete(chore.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function ChoreBoard({ isLocked }: { isLocked: boolean }) {
  const { data: chores = [] } = useChores();
  const { data: templates = [] } = useChoreTemplates();
  const toggleChore = useToggleChore();
  const addChore = useAddChore();
  const reassignChore = useReassignChore();
  const deleteChore = useDeleteChore();
  const addTemplate = useAddChoreTemplate();

  const [newTemplate, setNewTemplate] = useState('');
  const [kbOpen, setKbOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || isLocked) return;

    const targetAssignee = String(over.id);
    const dragData = active.data.current;

    if (dragData?.type === 'template') {
      // Copy reusable chore from bank into target person's column
      addChore.mutate({ title: dragData.title, assignee: targetAssignee });
    } else if (dragData?.type === 'chore' && dragData.assignee !== targetAssignee) {
      // Move existing active chore between columns
      reassignChore.mutate({ id: dragData.id, assignee: targetAssignee });
    }
  };

  const handleCreateTemplate = () => {
    if (!newTemplate.trim()) return;
    addTemplate.mutate(newTemplate.trim());
    setNewTemplate('');
    setKbOpen(false);
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Left Panel: Master Chore Bank */}
          <div className="bg-white rounded-3xl p-4 border border-stone-200/80 shadow-xs flex flex-col gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-stone-100 text-stone-800 border border-stone-200 font-extrabold text-lg">
              Chore Bank
            </div>

            {!isLocked && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTemplate}
                  onFocus={() => setKbOpen(true)}
                  onChange={(e) => setNewTemplate(e.target.value)}
                  placeholder="New bank chore..."
                  className="flex-1 min-w-0 bg-[#FAF8F5] border border-stone-200 rounded-xl px-3 py-2.5 text-base text-stone-800"
                />
                <button
                  type="button"
                  onClick={handleCreateTemplate}
                  className="px-3.5 bg-[#81B29A] text-white rounded-xl font-bold flex items-center justify-center"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            )}

            <p className="text-xs text-stone-400 font-medium px-1">
              {isLocked ? 'Unlock Parent Mode to assign chores.' : 'Drag a chore to any column ->'}
            </p>

            <div className="flex flex-col gap-2.5">
              {templates.map((tpl: any) => (
                <DraggableTemplate key={tpl.id} template={tpl} disabled={isLocked} />
              ))}
            </div>
          </div>

          {/* Right 3 Columns: Kids, Parents, Everyone */}
          <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-5">
            {COLUMNS.map((col) => (
              <AssigneeColumn
                key={col.id}
                col={col}
                chores={chores.filter((c: any) => c.assignee === col.id)}
                isLocked={isLocked}
                onToggle={(id, completed) => toggleChore.mutate({ id, completed })}
                onDelete={(id) => deleteChore.mutate(id)}
              />
            ))}
          </div>
        </div>

        <TouchKeyboard
          visible={kbOpen}
          value={newTemplate}
          onChange={setNewTemplate}
          onSubmit={handleCreateTemplate}
          onClose={() => setKbOpen(false)}
        />
      </div>
    </DndContext>
  );
}
