/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  ReferenceArea
} from 'recharts';
import { 
  Settings, 
  Activity, 
  CheckCircle2, 
  XCircle, 
  Download, 
  Plus, 
  Trash2,
  Construction,
  Info,
  ChevronRight
} from 'lucide-react';
import { analyzeBeam, BeamInput, NodeResult, DesignResult } from './engine';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

  // ... (previous imports)

export default function App() {
  const [input, setInput] = useState<BeamInput>({
    L: 8.0,
    b: 1.0,
    H: 0.6,
    fc: 21,
    fy: 420,
    r: 0.05,
    Ks: 10000,
    qa: 150,
    pointLoads: [
      { magnitude_kN: 300, position_m: 1.5 },
      { magnitude_kN: 400, position_m: 4.0 },
      { magnitude_kN: 300, position_m: 6.5 },
    ],
    distributedLoad: 25,
  });

  const results = useMemo(() => {
    try {
      console.log('Recalculando viga con:', input);
      return analyzeBeam(input, 100);
    } catch (e) {
      console.error('Error en análisis:', e);
      return null;
    }
  }, [input]);

  const handleInputChange = (field: keyof BeamInput, value: number) => {
    setInput(prev => ({ ...prev, [field]: value }));
  };

  const addPointLoad = () => {
    setInput(prev => ({
      ...prev,
      pointLoads: [...prev.pointLoads, { magnitude_kN: 100, position_m: prev.L / 2 }]
    }));
  };

  const removePointLoad = (index: number) => {
    setInput(prev => ({
      ...prev,
      pointLoads: prev.pointLoads.filter((_, i) => i !== index)
    }));
  };

  const updatePointLoad = (index: number, field: 'magnitude_kN' | 'position_m', value: number) => {
    setInput(prev => ({
      ...prev,
      pointLoads: prev.pointLoads.map((p, i) => i === index ? { ...p, [field]: value } : p)
    }));
  };

  // Generamos una clave única para los gráficos para forzar re-renderizado
  const calculationKey = useMemo(() => {
    return `${input.L}-${input.b}-${input.H}-${input.fc}-${input.fy}-${input.Ks}-${input.distributedLoad}-${input.pointLoads.length}`;
  }, [input]);

  return (
    <div className="min-h-screen bg-[#0F172A] font-sans text-[#94A3B8] flex flex-col p-6 overflow-hidden h-screen box-border">
      {/* Header */}
      <header className="flex justify-between items-baseline border-b border-[#1E293B] pb-4 mb-5 shrink-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">WinklerBeam Pro</h1>
          <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#1E293B] rounded text-[#38BDF8]">ACI 318-19 ENGIN V2.4</span>
        </div>
        <div className="flex items-center gap-4 text-right">
          <div className="font-mono text-[10px] text-[#64748B]">
            <div>PROJECT ID: STR-VIG-2024-089</div>
            <div>STATUS: CALCULATION_COMPLETED</div>
          </div>
        </div>
      </header>

      <main className="grid grid-cols-[240px_1fr_240px] gap-5 flex-grow min-h-0 overflow-hidden">
        <aside className="bg-[#111827] border border-[#1E293B] rounded-lg flex flex-col max-h-full overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E293B] bg-[#151C2C] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] rounded-t-lg">
            Parámetros de Entrada
          </div>
          
          <div className="p-4 flex flex-col gap-4 overflow-y-auto custom-scrollbar flex-grow">
            <div className="grid grid-cols-1 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-medium text-[#475569]">Geometría (L, b, H) [m]</label>
                <div className="flex gap-2">
                  <InputBase value={input.L} onChange={(v) => handleInputChange('L', v)} />
                  <InputBase value={input.b} onChange={(v) => handleInputChange('b', v)} />
                  <InputBase value={input.H} onChange={(v) => handleInputChange('H', v)} />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-medium text-[#475569]">Materiales (f'c, fy) [MPa]</label>
                <div className="flex gap-2">
                  <InputBase value={input.fc} onChange={(v) => handleInputChange('fc', v)} />
                  <InputBase value={input.fy} onChange={(v) => handleInputChange('fy', v)} />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-medium text-[#475569]">Ks [kN/m³] / qa [kPa]</label>
                <div className="flex gap-2">
                  <InputBase value={input.Ks} onChange={(v) => handleInputChange('Ks', v)} />
                  <InputBase value={input.qa} onChange={(v) => handleInputChange('qa', v)} />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-medium text-[#475569]">Carga Distribuida [kN/m]</label>
                <InputBase value={input.distributedLoad} onChange={(v) => handleInputChange('distributedLoad', v)} />
              </div>

              <div className="mt-2 text-[#475569]">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-medium">Cargas Puntuales</label>
                  <button 
                    onClick={addPointLoad}
                    className="p-1 hover:bg-[#1E293B] text-[#38BDF8] rounded transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {input.pointLoads.map((p, i) => (
                    <div key={i} className="flex gap-2 items-center bg-[#0F172A] p-2 rounded border border-[#1E293B] group">
                      <InputBase
                        value={p.magnitude_kN}
                        onChange={(v) => updatePointLoad(i, 'magnitude_kN', v)}
                        placeholder="Mag"
                      />
                      <InputBase
                        value={p.position_m}
                        onChange={(v) => updatePointLoad(i, 'position_m', v)}
                        placeholder="Pos"
                      />
                      <button 
                        onClick={() => removePointLoad(i)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-rose-500 hover:bg-rose-500/10 rounded transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Panel - Charts */}
        <section className="bg-[#111827] border border-[#1E293B] rounded-lg flex flex-col overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-[#1E293B] bg-[#151C2C] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] rounded-t-lg">
            Análisis de Lecho Elástico (Diferencias Finitas n=100)
          </div>

          <div className="p-4 flex flex-col gap-4 overflow-y-auto custom-scrollbar flex-grow">
            <DiagramContainer 
              title="DISTRIBUCIÓN DE PRESIONES vs ADMISIBLE" 
              subtitle={`q_max: ${results?.design.qMax.toFixed(1)} kPa`}
              color="#38BDF8" 
              data={results?.nodes || []} 
              dataKey="q" 
              threshold={input.qa} 
            />
            <DiagramContainer 
              title="DIAGRAMA DE MOMENTOS FLECTORES" 
              subtitle={`M_max+: ${results?.design.maxPosMoment.toFixed(1)} kNm`}
              color="#F472B6" 
              data={results?.nodes || []} 
              dataKey="M" 
            />
            <DiagramContainer 
              title="FUERZA CORTANTE" 
              subtitle={`V_max: ${results?.design.maxShear.toFixed(1)} kN`}
              color="#22C55E" 
              data={results?.nodes || []} 
              dataKey="V" 
            />
          </div>
        </section>

        {/* Right Panel - Results */}
        <aside className="bg-[#111827] border border-[#1E293B] rounded-lg flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E293B] bg-[#151C2C] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] rounded-t-lg flex justify-between items-center">
            <span>Resultados de Diseño</span>
            <span className="text-[10px] text-[#38BDF8]">ACI 318-19</span>
          </div>
          
          <div className="p-4 flex flex-col gap-3 overflow-y-auto custom-scrollbar flex-grow">
            <StatusItem 
              label="VERIFICACIÓN RIGIDEZ" 
              value={`λL = ${results?.design.lambdaL.toFixed(2)}`}
              check={results?.design.isFlexible ? "COMPORTAMIENTO FLEXIBLE" : "COMPORTAMIENTO RÍGIDO"}
              color="#38BDF8"
            />
            <StatusItem 
              label="PRESIÓN DEL SUELO (qa)" 
              value={`${results?.design.qMax.toFixed(1)} < ${input.qa}`}
              check={results?.design.isSafe ? "CAPACIDAD ADMISIBLE OK" : "SOBREPASA CAPACIDAD"}
              color="#22C55E"
            />
            <StatusItem 
              label="ACERO REQUERIDO (As)" 
              value={`${results?.design.asRequiredPos.toFixed(2)} cm²`}
              check={`${results?.design.asMin.toFixed(2)} cm² (Mínimo)`}
              color="#F59E0B"
            />
            <StatusItem 
              label="CORTANTE CONCRETO (φVc)" 
              value={`${results?.design.phiVc.toFixed(1)} kN`}
              check={results?.design.requiresStirrups ? "V_u > φV_c: ESTRIBOS REQ." : "φV_c OK"}
              color={results?.design.requiresStirrups ? "#EF4444" : "#22C55E"}
            />

            {results?.design.suggestSkinArmor && (
              <div className="mt-2 p-3 bg-[#151C2C] border border-[#1E293B] border-l-2 border-l-[#38BDF8] rounded">
                <p className="text-[10px] text-[#64748B] mb-1 font-bold">RECOMENDACIÓN</p>
                <p className="text-[11px] text-[#F8FAFC]">Colocar armadura de piel por H &gt; 60cm</p>
              </div>
            )}
          </div>
        </aside>
      </main>
      
      <footer className="mt-4 text-center shrink-0">
        <p className="font-mono text-[9px] text-[#475569] uppercase tracking-widest">
           System Ready | CPU Normal | SI Units
        </p>
      </footer>
    </div>
  );
}

function InputBase({ value, onChange, placeholder }: { value: number, onChange: (v: number) => void, placeholder?: string }) {
  // Usamos un estado interno para permitir el tipado fluido (ej: borrar y escribir)
  const [internal, setInternal] = useState(value.toString());

  // Sincronizar hacia abajo si el valor cambia externamente
  useEffect(() => {
    if (parseFloat(internal) !== value) {
      setInternal(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInternal(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <input
      type="text"
      className="w-full bg-[#0F172A] border border-[#334155] rounded px-2 py-1 text-[11px] font-mono text-[#F1F5F9] focus:ring-1 focus:ring-[#38BDF8]/50 focus:border-[#38BDF8] outline-none transition-all"
      value={internal}
      onChange={handleChange}
      placeholder={placeholder}
    />
  );
}


function StatusItem({ label, value, check, color }: { label: string, value: string, check: string, color: string }) {
  return (
    <div className="bg-[#151C2C] p-3 rounded border border-[#1E293B] border-l-[3px]" style={{ borderLeftColor: color }}>
      <div className="text-[10px] text-[#64748B] mb-1 font-medium">{label}</div>
      <div className="text-sm font-mono text-[#F8FAFC] font-bold">{value}</div>
      <div className="mt-1 flex items-center gap-1.5" style={{ color }}>
        <CheckCircle2 className="w-3 h-3" />
        <span className="text-[10px] font-semibold">{check}</span>
      </div>
    </div>
  );
}

function InputGroup({ label, value, onChange }: { label: string, value: number, onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-medium text-[#475569]">{label}</label>
      <input
        type="number"
        step="any"
        className="w-full bg-[#0F172A] border border-[#334155] rounded px-2.5 py-1.5 text-xs font-mono text-[#F1F5F9] focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500 outline-none transition-all"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      />
    </div>
  );
}

function SummaryItem({ label, value, status, details }: { label: string, value: string, status?: 'pass' | 'fail', details?: string }) {
  return (
    <div className="flex items-center justify-between group">
      <div>
        <p className="text-[10px] text-[#64748B] uppercase font-bold tracking-widest">{label}</p>
        {details && <p className="text-[10px] text-[#475569] font-mono">{details}</p>}
      </div>
      <div className={cn(
        "px-2 py-0.5 rounded text-[10px] font-bold font-mono",
        status === 'pass' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : 
        status === 'fail' ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" : 
        "bg-[#1E293B] text-[#F8FAFC]"
      )}>
        {value}
      </div>
    </div>
  );
}

function ResultCard({ title, icon, metrics }: { title: string, icon: React.ReactNode, metrics: { label: string, value: string }[] }) {
  return (
    <div className="bg-[#111827] p-4 rounded-lg border border-[#1E293B] flex flex-col gap-4">
      <div className="flex items-center gap-2 border-b border-[#1E293B] pb-2">
        <div className="p-1.5 bg-[#0F172A] rounded">{icon}</div>
        <h4 className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">{title}</h4>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {metrics.map((m, i) => (
          <div key={i} className={i === metrics.length - 1 && metrics.length === 3 ? "col-span-2" : ""}>
            <p className="text-[10px] font-bold text-[#475569] uppercase tracking-widest mb-1">{m.label}</p>
            <p className="text-base font-bold text-[#F8FAFC] font-mono">{m.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function DiagramContainer({ title, subtitle, color, data, dataKey, threshold }: { title: string, subtitle: string, color: string, data: NodeResult[], dataKey: keyof NodeResult, threshold?: number }) {
  return (
    <div className="bg-[#0F172A] border border-[#1E293B] rounded p-3 flex flex-col gap-2 shrink-0 min-w-0 w-full overflow-hidden">
      <div className="flex justify-between items-center px-1">
        <h4 className="text-[10px] text-[#64748B] font-semibold uppercase">{title}</h4>
        <span className="text-[10px] font-mono font-bold" style={{ color }}>{subtitle}</span>
      </div>
      <div className="h-28 w-full block relative min-w-[100px]">
        <ResponsiveContainer width="100%" height={112} minWidth={0}>
          <LineChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1E293B" />
            <XAxis dataKey="x" hide />
            <YAxis stroke="#475569" fontSize={8} axisLine={false} tickLine={false} />
            <Tooltip 
              contentStyle={{ background: '#111827', border: '1px solid #1E293B', borderRadius: '4px', fontSize: '10px', color: '#fff' }}
              itemStyle={{ padding: 0 }}
              labelStyle={{ display: 'none' }}
              isAnimationActive={false}
            />
            {threshold !== undefined && (
              <ReferenceArea y1={threshold} y2={threshold * 2} fillOpacity={0.05} fill="#EF4444" />
            )}
            <Line 
              type="monotone" 
              dataKey={dataKey} 
              stroke={color} 
              strokeWidth={2} 
              dot={false} 
              activeDot={{ r: 3, strokeWidth: 0 }} 
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string, value: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-[#1E293B]">
      <span className="text-[11px] text-[#94A3B8]">{label}</span>
      <span className="text-xs font-bold text-[#F8FAFC] font-mono">{value}</span>
    </div>
  );
}
