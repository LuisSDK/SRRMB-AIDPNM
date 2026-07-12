import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Grupo = {
  id: string;
  nome: string;
};

export type Screener = {
  id: string;
  nome: string;
  grupo_id: string;
  ativo: boolean;
  criado_em: string;
};

export type Objeto = {
  id: string;
  codigo: string;
  descricao: string;
  icone: string;
  ativo: boolean;
  criado_em: string;
};

export type Escala = {
  id: string;
  semana: number;
  dia_semana: number;
  turno: string;
  grupo_id: string;
};

export type Revista = {
  id: string;
  criado_em: string;
  grupo_id: string;
  screener_id: string;
  nome_passageiro: string;
  voo: string;
  destino: string;
  motivo: 'ALEATORIO' | 'SUSPEITO';
  observacao: string | null;
  objetos_encontrados: string[] | null;
  qr_raw: string | null;
};

export type TrocaTurno = {
  id: string;
  criado_em: string;
  grupo_id: string;
  screener_saiu_id: string | null;
  screener_entrou_id: string;
};

export type LogAdmin = {
  id: string;
  criado_em: string;
  acao: string;
  detalhes: string | null;
};

export type Configuracao = {
  chave: string;
  valor: string;
  updated_em: string;
};
