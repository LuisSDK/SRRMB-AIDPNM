import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Grupo, Screener, Objeto, LogAdmin } from '../lib/supabase';
import { DIAS_SEMANA, getEscalasBySemana, setSemanaAtual, getSemanaAtual } from '../lib/schedule';

type Props = { onBack: () => void };
type Tab = 'dashboard' | 'screeners' | 'objetos' | 'escalas' | 'logs' | 'senha';

export default function AdminPanel({ onBack }: Props) {
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('dashboard');

  const handleLogin = async () => {
    const { data } = await supabase
      .from('configuracoes')
      .select('valor')
      .eq('chave', 'senha_admin')
      .maybeSingle();
    if (data && data.valor === pin) {
      setAuthed(true);
      setError('');
    } else {
      setError('Senha incorreta.');
    }
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-700 mb-4">
                <svg className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
              </div>
              <h1 className="text-xl font-bold text-white">Área Administrativa</h1>
              <p className="text-slate-400 text-sm mt-1">Acesso restrito a supervisores</p>
            </div>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              placeholder="Senha de administrador"
              className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 mb-3"
              autoFocus
            />
            {error && <p className="text-red-400 text-sm mb-3">{error}</p>}
            <div className="flex gap-2">
              <button onClick={onBack} className="px-4 py-3 rounded-xl bg-slate-700 text-slate-200 font-medium hover:bg-slate-600 transition-colors">
                Voltar
              </button>
              <button onClick={handleLogin} className="flex-1 px-4 py-3 rounded-xl bg-sky-500 text-white font-semibold hover:bg-sky-400 transition-colors">
                Entrar
              </button>
            </div>
            <p className="text-slate-500 text-xs text-center mt-4">Senha padrão: admin123 (altere após o primeiro acesso)</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between flex-wrap gap-2">
          <h1 className="text-xl font-bold text-white">Painel Administrativo</h1>
          <button onClick={onBack} className="px-4 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-600 transition-colors">
            ← Voltar ao Sistema
          </button>
        </div>
        <div className="max-w-6xl mx-auto px-4 pb-3 flex gap-1 overflow-x-auto">
          {([
            { key: 'dashboard', label: 'Dashboard' },
            { key: 'screeners', label: 'Screeners' },
            { key: 'objetos', label: 'Códigos' },
            { key: 'escalas', label: 'Escalas' },
            { key: 'logs', label: 'Atividade' },
            { key: 'senha', label: 'Senha' },
          ] as const).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${tab === t.key ? 'bg-sky-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4">
        {tab === 'dashboard' && <DashboardTab />}
        {tab === 'screeners' && <ScreenersTab />}
        {tab === 'objetos' && <ObjetosTab />}
        {tab === 'escalas' && <EscalasTab />}
        {tab === 'logs' && <LogsTab />}
        {tab === 'senha' && <SenhaTab />}
      </div>
    </div>
  );
}

function DashboardTab() {
  const [stats, setStats] = useState({ revistas: 0, screeners: 0, objetos: 0, grupos: 0 });

  useEffect(() => {
    async function load() {
      const [{ count: r }, { count: s }, { count: o }, { count: g }] = await Promise.all([
        supabase.from('revistas').select('*', { count: 'exact', head: true }),
        supabase.from('screeners').select('*', { count: 'exact', head: true }).eq('ativo', true),
        supabase.from('objetos').select('*', { count: 'exact', head: true }).eq('ativo', true),
        supabase.from('grupos').select('*', { count: 'exact', head: true }),
      ]);
      setStats({ revistas: r || 0, screeners: s || 0, objetos: o || 0, grupos: g || 0 });
    }
    load();
  }, []);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {[
        { label: 'Revistas Registadas', value: stats.revistas, color: 'text-sky-400' },
        { label: 'Screeners Ativos', value: stats.screeners, color: 'text-green-400' },
        { label: 'Códigos de Objetos', value: stats.objetos, color: 'text-amber-400' },
        { label: 'Grupos', value: stats.grupos, color: 'text-purple-400' },
      ].map((c) => (
        <div key={c.label} className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
          <p className="text-slate-400 text-sm">{c.label}</p>
          <p className={`text-3xl font-bold ${c.color}`}>{c.value}</p>
        </div>
      ))}
    </div>
  );
}

function ScreenersTab() {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [selectedGrupo, setSelectedGrupo] = useState('');
  const [screeners, setScreeners] = useState<Screener[]>([]);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    supabase.from('grupos').select('*').order('nome').then(({ data }) => {
      setGrupos(data || []);
      if (data && data.length > 0) setSelectedGrupo(data[0].id);
    });
  }, []);

  useEffect(() => {
    if (selectedGrupo) loadScreeners();
  }, [selectedGrupo]);

  const loadScreeners = async () => {
    const { data } = await supabase.from('screeners').select('*').eq('grupo_id', selectedGrupo).order('nome');
    setScreeners(data || []);
  };

  const addScreener = async () => {
    if (!newName.trim() || !selectedGrupo) return;
    await supabase.from('screeners').insert({ nome: newName.trim(), grupo_id: selectedGrupo });
    await supabase.from('logs_admin').insert({ acao: 'adicionou_screener', detalhes: newName.trim() });
    setNewName('');
    loadScreeners();
  };

  const toggleAtivo = async (s: Screener) => {
    await supabase.from('screeners').update({ ativo: !s.ativo }).eq('id', s.id);
    await supabase.from('logs_admin').insert({ acao: 'alterou_estado_screener', detalhes: `${s.nome}: ${s.ativo ? 'desativado' : 'ativado'}` });
    loadScreeners();
  };

  const deleteScreener = async (s: Screener) => {
    if (!confirm(`Remover "${s.nome}"? Esta ação não pode ser desfeita.`)) return;
    await supabase.from('screeners').delete().eq('id', s.id);
    await supabase.from('logs_admin').insert({ acao: 'removeu_screener', detalhes: s.nome });
    loadScreeners();
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <label className="block text-slate-400 text-xs font-medium mb-1">Grupo</label>
            <select value={selectedGrupo} onChange={(e) => setSelectedGrupo(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm focus:outline-none focus:border-sky-500">
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-slate-400 text-xs font-medium mb-1">Novo Screener</label>
            <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addScreener()} placeholder="Nome do screener" className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm focus:outline-none focus:border-sky-500" />
          </div>
          <button onClick={addScreener} className="px-4 py-2 rounded-lg bg-sky-500 text-white text-sm font-medium hover:bg-sky-400 transition-colors">Adicionar</button>
        </div>
      </div>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
        <h3 className="text-white font-bold mb-3">Screeners — Grupo {grupos.find((g) => g.id === selectedGrupo)?.nome}</h3>
        {screeners.length === 0 ? (
          <p className="text-slate-500 text-sm">Nenhum screener neste grupo.</p>
        ) : (
          <div className="space-y-2">
            {screeners.map((s) => (
              <div key={s.id} className="flex items-center justify-between bg-slate-700/40 rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className={`w-2.5 h-2.5 rounded-full ${s.ativo ? 'bg-green-500' : 'bg-slate-500'}`} />
                  <span className="text-white">{s.nome}</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => toggleAtivo(s)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${s.ativo ? 'bg-slate-600 text-slate-200 hover:bg-slate-500' : 'bg-green-600 text-white hover:bg-green-500'}`}>
                    {s.ativo ? 'Desativar' : 'Ativar'}
                  </button>
                  <button onClick={() => deleteScreener(s)} className="px-3 py-1.5 rounded-lg bg-red-900/50 text-red-300 text-sm font-medium hover:bg-red-800 transition-colors">Remover</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ObjetosTab() {
  const [objetos, setObjetos] = useState<Objeto[]>([]);
  const [newCodigo, setNewCodigo] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newIcon, setNewIcon] = useState('📦');

  useEffect(() => { loadObjetos(); }, []);

  const loadObjetos = async () => {
    const { data } = await supabase.from('objetos').select('*').order('codigo');
    setObjetos(data || []);
  };

  const addObjeto = async () => {
    if (!newCodigo.trim() || !newDesc.trim()) return;
    await supabase.from('objetos').insert({ codigo: newCodigo.trim(), descricao: newDesc.trim(), icone: newIcon || '📦' });
    await supabase.from('logs_admin').insert({ acao: 'adicionou_objeto', detalhes: `${newCodigo} - ${newDesc}` });
    setNewCodigo(''); setNewDesc(''); setNewIcon('📦');
    loadObjetos();
  };

  const toggleAtivo = async (o: Objeto) => {
    await supabase.from('objetos').update({ ativo: !o.ativo }).eq('id', o.id);
    await supabase.from('logs_admin').insert({ acao: 'alterou_estado_objeto', detalhes: `${o.codigo}: ${o.ativo ? 'desativado' : 'ativado'}` });
    loadObjetos();
  };

  const deleteObjeto = async (o: Objeto) => {
    if (!confirm(`Remover o código "${o.codigo} - ${o.descricao}"?`)) return;
    await supabase.from('objetos').delete().eq('id', o.id);
    await supabase.from('logs_admin').insert({ acao: 'removeu_objeto', detalhes: `${o.codigo} - ${o.descricao}` });
    loadObjetos();
  };

  const commonIcons = ['🔪', '✂️', '💧', '🔫', '🧴', '🔋', '🔥', '🧯', '🔨', '📦', '⚠️', '🚫'];

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
        <h3 className="text-white font-bold mb-3">Adicionar Novo Código de Objeto</h3>
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <label className="block text-slate-400 text-xs font-medium mb-1">Código (4 dígitos)</label>
            <input type="text" value={newCodigo} onChange={(e) => setNewCodigo(e.target.value)} maxLength={4} placeholder="1234" className="w-24 px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm font-mono focus:outline-none focus:border-sky-500" />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-slate-400 text-xs font-medium mb-1">Descrição</label>
            <input type="text" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Ex: Faca" className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-sm focus:outline-none focus:border-sky-500" />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-medium mb-1">Ícone</label>
            <input type="text" value={newIcon} onChange={(e) => setNewIcon(e.target.value)} className="w-16 px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white text-center text-lg focus:outline-none focus:border-sky-500" />
          </div>
          <button onClick={addObjeto} className="px-4 py-2 rounded-lg bg-sky-500 text-white text-sm font-medium hover:bg-sky-400 transition-colors">Adicionar</button>
        </div>
        <div className="flex gap-1 mt-2 flex-wrap">
          {commonIcons.map((icon) => (
            <button key={icon} onClick={() => setNewIcon(icon)} className="w-9 h-9 rounded-lg bg-slate-700 text-lg hover:bg-slate-600 transition-colors">{icon}</button>
          ))}
        </div>
      </div>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
        <h3 className="text-white font-bold mb-3">Códigos Registados</h3>
        {objetos.length === 0 ? (
          <p className="text-slate-500 text-sm">Nenhum código registado. Adicione os códigos dos artigos proibidos.</p>
        ) : (
          <div className="space-y-2">
            {objetos.map((o) => (
              <div key={o.id} className="flex items-center justify-between bg-slate-700/40 rounded-xl px-4 py-3 flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{o.icone}</span>
                  <span className="text-white font-mono font-bold">{o.codigo}</span>
                  <span className="text-slate-400">—</span>
                  <span className="text-slate-200">{o.descricao}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${o.ativo ? 'bg-green-500/20 text-green-300' : 'bg-slate-600 text-slate-400'}`}>{o.ativo ? 'Ativo' : 'Inativo'}</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => toggleAtivo(o)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${o.ativo ? 'bg-slate-600 text-slate-200 hover:bg-slate-500' : 'bg-green-600 text-white hover:bg-green-500'}`}>{o.ativo ? 'Desativar' : 'Ativar'}</button>
                  <button onClick={() => deleteObjeto(o)} className="px-3 py-1.5 rounded-lg bg-red-900/50 text-red-300 text-sm font-medium hover:bg-red-800 transition-colors">Remover</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function EscalasTab() {
  const [semana, setSemana] = useState(1);
  const [semanaAtual, setSemanaAtualState] = useState(1);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [escalaMap, setEscalaMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function init() {
      const { data: g } = await supabase.from('grupos').select('*').order('nome');
      setGrupos(g || []);
      const sem = await getSemanaAtual();
      setSemana(sem);
      setSemanaAtualState(sem);
    }
    init();
  }, []);

  useEffect(() => {
    loadEscala();
  }, [semana, grupos]);

  const loadEscala = async () => {
    if (grupos.length === 0) return;
    setLoading(true);
    const escalas = await getEscalasBySemana(semana);
    const grupoMap: Record<string, string> = {};
    grupos.forEach((g) => { grupoMap[g.id] = g.nome; });
    const map: Record<string, string> = {};
    escalas.forEach((e) => {
      map[`${e.dia_semana}_${e.turno}`] = grupoMap[e.grupo_id] || '?';
    });
    setEscalaMap(map);
    setLoading(false);
  };

  const setSemanaAtualHandler = async (sem: number) => {
    await setSemanaAtual(sem);
    setSemanaAtualState(sem);
    await supabase.from('logs_admin').insert({ acao: 'alterou_semana_atual', detalhes: `Semana ${sem}` });
  };

  const turnos = ['08-14', '14-19', '19-02', '02-08', 'FOLGA'];
  const turnoLabels: Record<string, string> = {
    '08-14': '08h-14h', '14-19': '14h-19h', '19-02': '19h-02h', '02-08': '02h-08h', FOLGA: 'Folga',
  };
  const groupColors: Record<string, string> = {
    ALFA: 'bg-red-500/20 text-red-300',
    BRAVO: 'bg-blue-500/20 text-blue-300',
    CHARLIE: 'bg-green-500/20 text-green-300',
    DELTA: 'bg-amber-500/20 text-amber-300',
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-white font-bold">Configuração de Escalas</h3>
            <p className="text-slate-400 text-sm mt-1">Ciclo atual: Semana {semanaAtual}</p>
          </div>
          <div className="flex gap-2 items-center">
            <label className="text-slate-400 text-sm">Definir ciclo atual:</label>
            {[1, 2, 3, 4].map((s) => (
              <button key={s} onClick={() => setSemanaAtualHandler(s)} className={`w-10 h-10 rounded-lg font-bold text-sm transition-colors ${semanaAtual === s ? 'bg-sky-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>{s}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
        <div className="flex gap-2 mb-4">
          {[1, 2, 3, 4].map((s) => (
            <button key={s} onClick={() => setSemana(s)} className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${semana === s ? 'bg-sky-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>Semana {s}</button>
          ))}
        </div>
        {loading ? (
          <p className="text-slate-400 animate-pulse">A carregar...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400">
                  <th className="text-left py-2 px-2">Turno</th>
                  {DIAS_SEMANA.map((d) => <th key={d} className="text-center py-2 px-2">{d.slice(0, 3)}</th>)}
                </tr>
              </thead>
              <tbody>
                {turnos.map((t) => (
                  <tr key={t}>
                    <td className="py-2 px-2 text-slate-300 font-medium whitespace-nowrap">{turnoLabels[t]}</td>
                    {DIAS_SEMANA.map((_, dia) => {
                      const g = escalaMap[`${dia}_${t}`] || '—';
                      return (
                        <td key={dia} className="text-center py-1.5 px-1">
                          <span className={`inline-block px-2 py-1.5 rounded-lg text-xs font-bold ${groupColors[g] || 'bg-slate-700 text-slate-400'}`}>{g}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function LogsTab() {
  const [logs, setLogs] = useState<LogAdmin[]>([]);

  useEffect(() => {
    supabase.from('logs_admin').select('*').order('criado_em', { ascending: false }).limit(50).then(({ data }) => setLogs(data || []));
  }, []);

  const actionLabels: Record<string, string> = {
    adicionou_screener: 'Adicionou screener',
    removeu_screener: 'Removeu screener',
    alterou_estado_screener: 'Alterou estado de screener',
    adicionou_objeto: 'Adicionou código de objeto',
    removeu_objeto: 'Removeu código de objeto',
    alterou_estado_objeto: 'Alterou estado de objeto',
    alterou_semana_atual: 'Alterou semana atual',
    alterou_senha: 'Alterou senha admin',
  };

  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
      <h3 className="text-white font-bold mb-3">Registo de Atividades Administrativas</h3>
      {logs.length === 0 ? (
        <p className="text-slate-500 text-sm">Nenhuma atividade registada.</p>
      ) : (
        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="flex items-start gap-3 bg-slate-700/40 rounded-xl px-4 py-3">
              <div className="text-slate-400 text-xs font-mono whitespace-nowrap mt-0.5">
                {new Date(l.criado_em).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}
              </div>
              <div>
                <p className="text-slate-200 text-sm font-medium">{actionLabels[l.acao] || l.acao}</p>
                {l.detalhes && <p className="text-slate-400 text-xs mt-0.5">{l.detalhes}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SenhaTab() {
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [msg, setMsg] = useState('');

  const changePassword = async () => {
    if (newPass !== confirmPass) { setMsg('As senhas não coincidem.'); return; }
    if (newPass.length < 4) { setMsg('A senha deve ter pelo menos 4 caracteres.'); return; }
    await supabase.from('configuracoes').update({ valor: newPass, updated_em: new Date().toISOString() }).eq('chave', 'senha_admin');
    await supabase.from('logs_admin').insert({ acao: 'alterou_senha', detalhes: 'Senha alterada' });
    setMsg('Senha alterada com sucesso.');
    setNewPass(''); setConfirmPass('');
  };

  return (
    <div className="max-w-md">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5 space-y-4">
        <h3 className="text-white font-bold">Alterar Senha de Administrador</h3>
        <div>
          <label className="block text-slate-400 text-xs font-medium mb-1">Nova senha</label>
          <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white focus:outline-none focus:border-sky-500" />
        </div>
        <div>
          <label className="block text-slate-400 text-xs font-medium mb-1">Confirmar senha</label>
          <input type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-600 text-white focus:outline-none focus:border-sky-500" />
        </div>
        {msg && <p className={`text-sm ${msg.includes('sucesso') ? 'text-green-400' : 'text-red-400'}`}>{msg}</p>}
        <button onClick={changePassword} className="px-4 py-2.5 rounded-xl bg-sky-500 text-white font-medium hover:bg-sky-400 transition-colors">Alterar Senha</button>
      </div>
    </div>
  );
}
