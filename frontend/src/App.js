import React, { useState } from 'react';
import axios from 'axios';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { Zap, Trophy, Clock, Hash, ChevronDown, ChevronUp, Loader, AlertCircle, CheckCircle } from 'lucide-react';
import './App.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const ALL_MODELS = [
  { id: 'claude-opus-4-6', label: 'Claude Opus 4.6', provider: 'anthropic', color: '#f97316' },
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', provider: 'anthropic', color: '#fb923c' },
  { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5', provider: 'anthropic', color: '#fdba74' },
  { id: 'gpt-4o', label: 'GPT-4o', provider: 'openai', color: '#22c55e' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', provider: 'openai', color: '#4ade80' },
  { id: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo', provider: 'openai', color: '#86efac' },
];

const SCORE_COLORS = { accuracy: '#f97316', relevance: '#3b82f6', tone: '#a855f7', overall: '#22c55e' };

function ScoreBar({ label, value, reason }) {
  const color = SCORE_COLORS[label] || '#6b7280';
  return (
    <div className="score-bar-wrap">
      <div className="score-bar-header">
        <span className="score-label">{label}</span>
        <span className="score-value" style={{ color }}>{value}/10</span>
      </div>
      <div className="score-bar-bg">
        <div className="score-bar-fill" style={{ width: `${value * 10}%`, background: color }} />
      </div>
      {reason && <div className="score-reason">{reason}</div>}
    </div>
  );
}

function ModelCard({ result, isWinner }) {
  const [expanded, setExpanded] = useState(false);
  const model = ALL_MODELS.find(m => m.id === result.model);
  const color = model?.color || '#6b7280';
  const hasError = !!result.error;
  const scores = result.scores || {};

  return (
    <div className={`model-card ${isWinner ? 'winner' : ''} ${hasError ? 'error-card' : ''}`} style={{ '--accent': color }}>
      {isWinner && (
        <div className="winner-badge">
          <Trophy size={12} /> WINNER
        </div>
      )}
      <div className="card-header">
        <div>
          <div className="model-name">{model?.label || result.model}</div>
          <div className={`provider-tag ${result.provider}`}>{result.provider}</div>
        </div>
        <div className="card-meta">
          <span><Clock size={12} /> {result.latency_ms}ms</span>
          <span><Hash size={12} /> {result.token_count} tokens</span>
        </div>
      </div>

      {hasError ? (
        <div className="error-msg"><AlertCircle size={14} /> {result.error}</div>
      ) : (
        <>
          <div className="scores-grid">
            {['accuracy', 'relevance', 'tone', 'overall'].map(key =>
              scores[key] ? (
                <ScoreBar key={key} label={key} value={scores[key].score} reason={scores[key].reason} />
              ) : null
            )}
          </div>
          <button className="expand-btn" onClick={() => setExpanded(v => !v)}>
            {expanded ? <><ChevronUp size={14}/> Hide Output</> : <><ChevronDown size={14}/> Show Output</>}
          </button>
          {expanded && <div className="output-box">{result.output}</div>}
        </>
      )}
    </div>
  );
}

function RadarComp({ results }) {
  const data = ['accuracy', 'relevance', 'tone', 'overall'].map(key => {
    const point = { subject: key.charAt(0).toUpperCase() + key.slice(1) };
    results.forEach(r => {
      if (r.scores?.[key]) {
        point[r.model.split('-').slice(0, 2).join('-')] = r.scores[key].score;
      }
    });
    return point;
  });

  return (
    <ResponsiveContainer width="100%" height={320}>
      <RadarChart data={data}>
        <PolarGrid stroke="#2a2a3e" />
        <PolarAngleAxis dataKey="subject" tick={{ fill: '#9ca3af', fontSize: 12 }} />
        <PolarRadiusAxis angle={90} domain={[0, 10]} tick={{ fill: '#6b7280', fontSize: 10 }} />
        {results.filter(r => !r.error).map((r, i) => {
          const model = ALL_MODELS.find(m => m.id === r.model);
          const key = r.model.split('-').slice(0, 2).join('-');
          return (
            <Radar key={r.model} name={model?.label || r.model} dataKey={key}
              stroke={model?.color || '#fff'} fill={model?.color || '#fff'} fillOpacity={0.15} strokeWidth={2} />
          );
        })}
        <Legend wrapperStyle={{ fontSize: 12, color: '#9ca3af' }} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

function BarComp({ results }) {
  const data = results.filter(r => !r.error).map(r => {
    const model = ALL_MODELS.find(m => m.id === r.model);
    return {
      name: model?.label?.split(' ').slice(1).join(' ') || r.model,
      Accuracy: r.scores?.accuracy?.score || 0,
      Relevance: r.scores?.relevance?.score || 0,
      Tone: r.scores?.tone?.score || 0,
      Overall: r.scores?.overall?.score || 0,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} barCategoryGap="20%">
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3e" />
        <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} />
        <YAxis domain={[0, 10]} tick={{ fill: '#6b7280', fontSize: 11 }} />
        <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid #2a2a3e', color: '#e5e7eb' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Accuracy" fill={SCORE_COLORS.accuracy} radius={[3,3,0,0]} />
        <Bar dataKey="Relevance" fill={SCORE_COLORS.relevance} radius={[3,3,0,0]} />
        <Bar dataKey="Tone" fill={SCORE_COLORS.tone} radius={[3,3,0,0]} />
        <Bar dataKey="Overall" fill={SCORE_COLORS.overall} radius={[3,3,0,0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [context, setContext] = useState('');
  const [expected, setExpected] = useState('');
  const [selectedModels, setSelectedModels] = useState(['claude-sonnet-4-6', 'gpt-4o-mini']);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [activeChart, setActiveChart] = useState('radar');

  const toggleModel = (id) => {
    setSelectedModels(prev =>
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
  };

  const handleEvaluate = async () => {
    if (!prompt.trim()) { setError('Please enter a prompt.'); return; }
    if (selectedModels.length === 0) { setError('Select at least one model.'); return; }
    setError('');
    setLoading(true);
    setResult(null);
    try {
      const res = await axios.post(`${API_BASE}/evaluate`, {
        prompt: prompt.trim(),
        models: selectedModels,
        context: context.trim() || null,
        expected_output: expected.trim() || null,
      });
      setResult(res.data);
    } catch (e) {
      setError(e.response?.data?.detail || e.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <Zap size={22} className="logo-icon" />
            <span>LLM<span className="logo-accent">Eval</span></span>
          </div>
          <div className="header-sub">Test · Compare · Score · Win</div>
        </div>
      </header>

      <main className="main">
        {/* Input Panel */}
        <section className="panel input-panel">
          <h2 className="panel-title">Evaluation Setup</h2>

          <div className="form-group">
            <label>Prompt <span className="required">*</span></label>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Enter the prompt to evaluate across models..."
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Context <span className="optional">(optional)</span></label>
              <textarea className="textarea" rows={2} placeholder="Background context for the prompt..." value={context} onChange={e => setContext(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Expected Output <span className="optional">(optional)</span></label>
              <textarea className="textarea" rows={2} placeholder="Reference answer to compare against..." value={expected} onChange={e => setExpected(e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label>Select Models</label>
            <div className="model-grid">
              {ALL_MODELS.map(m => (
                <button
                  key={m.id}
                  className={`model-toggle ${selectedModels.includes(m.id) ? 'active' : ''} ${m.provider}`}
                  style={selectedModels.includes(m.id) ? { '--mc': m.color } : {}}
                  onClick={() => toggleModel(m.id)}
                >
                  {selectedModels.includes(m.id) && <CheckCircle size={12} />}
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="error-banner"><AlertCircle size={14}/> {error}</div>}

          <button className="eval-btn" onClick={handleEvaluate} disabled={loading}>
            {loading ? <><Loader size={16} className="spin"/> Evaluating...</> : <><Zap size={16}/> Run Evaluation</>}
          </button>
        </section>

        {/* Results */}
        {result && (
          <>
            <section className="panel results-panel">
              <div className="results-header">
                <h2 className="panel-title">Results</h2>
                {result.winner && (
                  <div className="winner-info">
                    <Trophy size={16}/> {ALL_MODELS.find(m => m.id === result.winner)?.label || result.winner} won
                  </div>
                )}
              </div>
              <div className="cards-grid">
                {result.results.map(r => (
                  <ModelCard key={r.model} result={r} isWinner={r.model === result.winner} />
                ))}
              </div>
            </section>

            <section className="panel chart-panel">
              <div className="chart-tabs">
                <button className={activeChart === 'radar' ? 'active' : ''} onClick={() => setActiveChart('radar')}>Radar View</button>
                <button className={activeChart === 'bar' ? 'active' : ''} onClick={() => setActiveChart('bar')}>Bar View</button>
              </div>
              {activeChart === 'radar' ? <RadarComp results={result.results} /> : <BarComp results={result.results} />}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
