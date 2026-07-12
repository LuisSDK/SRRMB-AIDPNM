import { supabase } from './supabase';
import type { Escala, Grupo } from './supabase';

export const TURNOS = [
  { slot: '08-14', label: '08h - 14h', start: 8, end: 14 },
  { slot: '14-19', label: '14h - 19h', start: 14, end: 19 },
  { slot: '19-02', label: '19h - 02h', start: 19, end: 26 },
  { slot: '02-08', label: '02h - 08h', start: 2, end: 8 },
];

export const DIAS_SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

export function getDiaSemana(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function getCurrentTurno(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const time = hours + minutes / 60;

  if (time >= 8 && time < 14) return '08-14';
  if (time >= 14 && time < 19) return '14-19';
  if (time >= 19 || time < 2) return '19-02';
  if (time >= 2 && time < 8) return '02-08';
  return 'FOLGA';
}

export async function getSemanaAtual(): Promise<number> {
  const { data } = await supabase
    .from('configuracoes')
    .select('valor')
    .eq('chave', 'semana_atual')
    .maybeSingle();
  return data ? parseInt(data.valor, 10) : 1;
}

export async function setSemanaAtual(semana: number): Promise<void> {
  await supabase
    .from('configuracoes')
    .update({ valor: String(semana), updated_em: new Date().toISOString() })
    .eq('chave', 'semana_atual');
}

export async function getGrupoOnDuty(date: Date): Promise<Grupo | null> {
  const dia = getDiaSemana(date);
  const turno = getCurrentTurno(date);
  const semana = await getSemanaAtual();

  const { data } = await supabase
    .from('escalas')
    .select('grupo_id')
    .eq('semana', semana)
    .eq('dia_semana', dia)
    .eq('turno', turno)
    .maybeSingle();

  if (!data) return null;

  const { data: grupo } = await supabase
    .from('grupos')
    .select('*')
    .eq('id', data.grupo_id)
    .maybeSingle();

  return grupo as Grupo;
}

export async function getEscalasBySemana(semana: number): Promise<Escala[]> {
  const { data, error } = await supabase
    .from('escalas')
    .select('*')
    .eq('semana', semana)
    .order('dia_semana', { ascending: true })
    .order('turno', { ascending: true });

  if (error) throw error;
  return data as Escala[];
}

export async function getAllGrupos(): Promise<Grupo[]> {
  const { data, error } = await supabase
    .from('grupos')
    .select('*')
    .order('nome', { ascending: true });

  if (error) throw error;
  return data as Grupo[];
}
