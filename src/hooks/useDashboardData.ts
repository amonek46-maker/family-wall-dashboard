'use client';

import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

const supabase = createClient();

export function useRealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel('family-dashboard-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chores' }, () => {
        queryClient.invalidateQueries({ queryKey: ['chores'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_templates' }, () => {
  queryClient.invalidateQueries({ queryKey: ['chore_templates'] });
})
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meals' }, () => {
        queryClient.invalidateQueries({ queryKey: ['meals'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groceries' }, () => {
        queryClient.invalidateQueries({ queryKey: ['groceries'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}

export function useChores() {
  return useQuery({
    queryKey: ['chores'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chores')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useToggleChore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { error } = await supabase.from('chores').update({ completed }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chores'] }),
  });
}

export function useAddChore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ title, assignee }: { title: string; assignee: string }) => {
      const { error } = await supabase.from('chores').insert({ title, assignee });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chores'] }),
  });
}

export function useMeals() {
  return useQuery({
    queryKey: ['meals'],
    queryFn: async () => {
      const { data, error } = await supabase.from('meals').select('*');
      if (error) throw error;
      const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return data.sort((a, b) => dayOrder.indexOf(a.day_of_week) - dayOrder.indexOf(b.day_of_week));
    },
  });
}

export function useUpdateMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, meal_name }: { id: string; meal_name: string }) => {
      const { error } = await supabase
        .from('meals')
        .update({ meal_name, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['meals'] }),
  });
}

export function useGroceries() {
  return useQuery({
    queryKey: ['groceries'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('groceries')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useAddGrocery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item_name: string) => {
      const { error } = await supabase.from('groceries').insert({ item_name });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groceries'] }),
  });
}

export function useToggleGrocery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, checked }: { id: string; checked: boolean }) => {
      const { error } = await supabase.from('groceries').update({ checked }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groceries'] }),
  });
}
export function useChoreTemplates() {
  return useQuery({
    queryKey: ['chore_templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chore_templates')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useAddChoreTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title: string) => {
      const { error } = await supabase.from('chore_templates').insert({ title });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chore_templates'] }),
  });
}

export function useReassignChore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, assignee }: { id: string; assignee: string }) => {
      const { error } = await supabase.from('chores').update({ assignee }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chores'] }),
  });
}

export function useDeleteChore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('chores').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chores'] }),
  });
}
