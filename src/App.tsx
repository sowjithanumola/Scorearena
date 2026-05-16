import React, { useState, useEffect } from 'react';
import { 
  Trophy, 
  RotateCcw, 
  UserPlus, 
  Target, 
  ArrowRight, 
  Users, 
  ChevronRight,
  Coins
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Constants ---
const BALL_TYPES = {
  NORMAL: 'NORMAL',
  WIDE: 'WIDE',
  NO_BALL: 'NO_BALL',
  WICKET: 'WICKET'
};

// --- Helper Components ---
const GlassCard = ({ children, className = "", onClick }) => (
  <div 
    onClick={onClick}
    className={`bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl transition-all ${onClick ? 'cursor-pointer active:scale-95' : ''} ${className}`}
  >
    {children}
  </div>
);

const Button = ({ children, onClick, variant = 'primary', className = "", disabled = false }) => {
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20",
    secondary: "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10",
    danger: "bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/20",
  };
  
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

export default function App() {
  const [view, setView] = useState('HOME'); 
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [newBatterName, setNewBatterName] = useState("");
  
  // Set Favicon on load
  useEffect(() => {
    const link = document.querySelector("link[rel~='icon']") || document.createElement('link');
    link.type = 'image/svg+xml';
    link.rel = 'icon';
    link.href = `data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🏆</text></svg>`;
    document.getElementsByTagName('head')[0].appendChild(link);
    document.title = "ScoreArena | Cricket Scorer";
  }, []);

  const [matchData, setMatchData] = useState({
    team1: "Team A",
    team2: "Team B",
    overs: 5,
    playersPerTeam: 11,
    tossWinner: null, // 1 or 2
    decision: null, // 'bat' or 'bowl'
  });

  const [gameState, setGameState] = useState({
    currentInnings: 1,
    target: null,
    isMatchOver: false,
    winner: null
  });

  const [openers, setOpeners] = useState({ opener1: "", opener2: "" });

  const [scoring, setScoring] = useState({
    battingTeam: 1, 
    score: 0,
    wickets: 0,
    balls: 0,
    extras: { wide: 0, noball: 0 },
    batters: [],
    activeBatterIdx: 0
  });

  const [overTimeline, setOverTimeline] = useState([]);

  // --- Logic Helpers ---
  const currentOverDisplay = `${Math.floor(scoring.balls / 6)}.${scoring.balls % 6}`;
  const runRate = scoring.balls > 0 ? ((scoring.score / scoring.balls) * 6).toFixed(2) : "0.00";
  const batTeamName = scoring.battingTeam === 1 ? matchData.team1 : matchData.team2;
  const bowlTeamName = scoring.battingTeam === 1 ? matchData.team2 : matchData.team1;

  // --- Handlers ---
  const handleTossWinnerSelect = (winnerId) => {
    setMatchData(prev => ({ ...prev, tossWinner: winnerId, decision: null }));
  };

  const handleDecisionSelect = (decision) => {
    const winner = matchData.tossWinner;
    const batFirstTeam = (winner === 1 && decision === 'bat') || (winner === 2 && decision === 'bowl') ? 1 : 2;
    
    setMatchData(prev => ({ ...prev, decision }));
    setScoring(prev => ({ ...prev, battingTeam: batFirstTeam }));
    setView('OPENERS');
  };

  const handleStartInnings = () => {
    if (!openers.opener1 || !openers.opener2) return;
    setScoring(prev => ({
      ...prev,
      batters: [
        { name: openers.opener1, runs: 0, balls: 0, status: 'playing' },
        { name: openers.opener2, runs: 0, balls: 0, status: 'playing' }
      ],
      activeBatterIdx: 0
    }));
    setView('LIVE');
  };

  const recordBall = (runs, type = BALL_TYPES.NORMAL) => {
    if (showWicketModal) return;

    setScoring(prev => {
      let nScore = prev.score + runs;
      let nWickets = prev.wickets;
      let nBalls = prev.balls;
      let nExtras = { ...prev.extras };
      let label = runs.toString();

      if (type === BALL_TYPES.WIDE || type === BALL_TYPES.NO_BALL) {
        nScore += 1;
        label = type === BALL_TYPES.WIDE ? 'Wd' : 'Nb';
        type === BALL_TYPES.WIDE ? nExtras.wide++ : nExtras.noball++;
      } else {
        nBalls += 1;
        if (type === BALL_TYPES.WICKET) {
          nWickets += 1;
          label = 'W';
          if (nWickets < matchData.playersPerTeam - 1) {
            setTimeout(() => setShowWicketModal(true), 500);
          }
        }
      }

      const nBatters = [...prev.batters];
      const striker = nBatters[prev.activeBatterIdx];
      if (type !== BALL_TYPES.WIDE) {
        striker.runs += runs;
        striker.balls += 1;
      }

      let nActive = prev.activeBatterIdx;
      const nonStrikerIdx = nBatters.findIndex((b, idx) => b.status === 'playing' && idx !== prev.activeBatterIdx);
      if (runs % 2 !== 0 && type !== BALL_TYPES.WICKET && nonStrikerIdx !== -1) nActive = nonStrikerIdx;
      if (nBalls % 6 === 0 && nBalls !== prev.balls && type !== BALL_TYPES.WIDE && type !== BALL_TYPES.NO_BALL) {
        if (nonStrikerIdx !== -1) nActive = nonStrikerIdx;
      }

      setOverTimeline(t => [...t, { label, runs }].slice(-12));
      
      const maxWickets = matchData.playersPerTeam - 1;
      const maxBalls = matchData.overs * 6;

      if (gameState.currentInnings === 1) {
        if (nWickets >= maxWickets || nBalls >= maxBalls) {
          setTimeout(() => setView('INNINGS_BREAK'), 600);
        }
      } else {
        if (nScore >= gameState.target) {
          setGameState(g => ({ ...g, isMatchOver: true, winner: batTeamName }));
          setTimeout(() => setView('SUMMARY'), 600);
        } else if (nWickets >= maxWickets || nBalls >= maxBalls) {
          setGameState(g => ({ ...g, isMatchOver: true, winner: bowlTeamName }));
          setTimeout(() => setView('SUMMARY'), 600);
        }
      }

      return { ...prev, score: nScore, wickets: nWickets, balls: nBalls, extras: nExtras, batters: nBatters, activeBatterIdx: nActive };
    });
  };

  const handleNewBatter = () => {
    if (!newBatterName.trim()) return;
    setScoring(prev => {
      const updatedBatters = [...prev.batters];
      updatedBatters[prev.activeBatterIdx].status = 'out';
      updatedBatters.push({ name: newBatterName, runs: 0, balls: 0, status: 'playing' });
      return { ...prev, batters: updatedBatters, activeBatterIdx: updatedBatters.length - 1 };
    });
    setNewBatterName("");
    setShowWicketModal(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans">
      <header className="px-4 py-4 border-b border-white/5 flex justify-between items-center sticky top-0 bg-slate-950/80 backdrop-blur-md z-50">
        <div className="flex items-center gap-2">
          <Trophy className="text-cyan-400 w-5 h-5" />
          <h1 className="text-lg font-black tracking-tighter">SCOREARENA</h1>
        </div>
        <button 
          onClick={() => window.location.reload()}
          className="p-2 rounded-full hover:bg-white/5 text-slate-400"
        >
          <RotateCcw size={18}/>
        </button>
      </header>

      <main className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {view === 'HOME' && (
            <motion.div key="home" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="max-w-4xl mx-auto py-16 px-6 text-center">
              <Trophy className="text-cyan-400 w-12 h-12 mx-auto mb-6" />
              <h2 className="text-4xl md:text-6xl font-black mb-6">Pro Cricket <span className="text-cyan-400">Scoring.</span></h2>
              <Button onClick={() => setView('SETUP')} className="mx-auto h-14 px-10 text-lg w-full md:w-auto">Start Match</Button>
            </motion.div>
          )}

          {view === 'SETUP' && (
            <motion.div key="setup" initial={{opacity:0, y: 10}} animate={{opacity:1, y: 0}} className="max-w-md mx-auto py-6 px-4">
              <h2 className="text-2xl font-bold text-white mb-6">Match Settings</h2>
              <GlassCard className="p-6 space-y-5">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Team Names</label>
                  <div className="space-y-3">
                    <input className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" value={matchData.team1} onChange={e => setMatchData({...matchData, team1: e.target.value})} placeholder="Team 1" />
                    <input className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" value={matchData.team2} onChange={e => setMatchData({...matchData, team2: e.target.value})} placeholder="Team 2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Overs</label>
                    <input type="number" className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" value={matchData.overs} onChange={e => setMatchData({...matchData, overs: parseInt(e.target.value) || 1})} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Players</label>
                    <input type="number" className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" value={matchData.playersPerTeam} onChange={e => setMatchData({...matchData, playersPerTeam: parseInt(e.target.value) || 2})} />
                  </div>
                </div>
                <Button onClick={() => setView('TOSS')} className="w-full h-14">Proceed to Toss <ChevronRight size={18}/></Button>
              </GlassCard>
            </motion.div>
          )}

          {view === 'TOSS' && (
            <motion.div key="toss" initial={{opacity:0}} animate={{opacity:1}} className="max-w-md mx-auto py-12 px-6 text-center">
              <div className="mb-6 inline-flex p-4 rounded-full bg-cyan-500/10 text-cyan-400">
                <Coins size={32} />
              </div>
              <h2 className="text-2xl font-black mb-8 text-white uppercase">
                {matchData.tossWinner ? "What's the decision?" : "Who won the toss?"}
              </h2>
              
              <div className="space-y-4">
                {!matchData.tossWinner ? (
                  <>
                    <GlassCard 
                      className={`p-6 border-2 transition-all ${matchData.tossWinner === 1 ? 'border-cyan-500 bg-cyan-500/5' : 'border-white/10 hover:border-white/20'}`} 
                      onClick={() => handleTossWinnerSelect(1)}
                    >
                      <p className="text-white font-bold text-lg">{matchData.team1}</p>
                    </GlassCard>
                    <GlassCard 
                      className={`p-6 border-2 transition-all ${matchData.tossWinner === 2 ? 'border-cyan-500 bg-cyan-500/5' : 'border-white/10 hover:border-white/20'}`} 
                      onClick={() => handleTossWinnerSelect(2)}
                    >
                      <p className="text-white font-bold text-lg">{matchData.team2}</p>
                    </GlassCard>
                  </>
                ) : (
                  <div className="space-y-6">
                    <p className="text-cyan-400 font-bold uppercase tracking-widest text-sm">
                      {matchData.tossWinner === 1 ? matchData.team1 : matchData.team2} won the toss
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                      <Button onClick={() => handleDecisionSelect('bat')} className="h-20 text-xl">BAT</Button>
                      <Button onClick={() => handleDecisionSelect('bowl')} variant="secondary" className="h-20 text-xl">BOWL</Button>
                    </div>
                    <button onClick={() => handleTossWinnerSelect(null)} className="text-slate-500 text-xs font-bold hover:text-white underline">Change Winner</button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'OPENERS' && (
            <motion.div key="openers" initial={{opacity:0}} animate={{opacity:1}} className="max-w-md mx-auto py-8 px-4">
              <GlassCard className="p-6">
                <h2 className="text-xl font-black text-white mb-6 flex items-center gap-2">
                  <Users className="text-cyan-400" size={20} /> {batTeamName} Openers
                </h2>
                <div className="space-y-4">
                  <input className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" placeholder="Striker Name" value={openers.opener1} onChange={e => setOpeners({...openers, opener1: e.target.value})} />
                  <input className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none" placeholder="Non-Striker Name" value={openers.opener2} onChange={e => setOpeners({...openers, opener2: e.target.value})} />
                  <Button disabled={!openers.opener1 || !openers.opener2} onClick={handleStartInnings} className="w-full h-14">Start Match</Button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {view === 'LIVE' && (
            <motion.div key="live" initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto py-4 px-3">
              <AnimatePresence>
                {showWicketModal && (
                  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <GlassCard className="p-8 w-full max-w-sm border-red-500/30">
                      <h3 className="text-2xl font-black text-white mb-2">Wicket Out!</h3>
                      <p className="text-slate-400 mb-6">Enter next batter name:</p>
                      <input autoFocus className="w-full bg-slate-800 border border-white/10 rounded-xl p-4 text-white mb-6 outline-none focus:border-red-500" value={newBatterName} onChange={e => setNewBatterName(e.target.value)} />
                      <Button onClick={handleNewBatter} className="w-full !bg-red-600 h-14">Continue</Button>
                    </GlassCard>
                  </div>
                )}
              </AnimatePresence>

              <GlassCard className="mb-6 bg-gradient-to-br from-slate-900 to-blue-900/40 p-8">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-cyan-400 font-bold uppercase text-xs tracking-widest mb-1">{batTeamName}</p>
                    <h2 className="text-7xl font-black text-white">{scoring.score}<span className="text-slate-500 text-3xl"> / {scoring.wickets}</span></h2>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400 font-bold uppercase text-[10px] mb-1">Overs</p>
                    <p className="text-3xl text-white font-black">{currentOverDisplay}</p>
                  </div>
                </div>
              </GlassCard>

              <div className="grid grid-cols-4 gap-2 mb-6">
                {[0,1,2,3,4,6].map(n => (
                  <button key={n} onClick={() => recordBall(n)} className={`h-16 rounded-xl font-black text-xl transition-all active:scale-95 ${n === 4 || n === 6 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-100 hover:bg-slate-700'}`}>{n}</button>
                ))}
                <button onClick={() => recordBall(0, BALL_TYPES.WICKET)} className="h-16 rounded-xl bg-red-600 text-white font-black text-xl active:scale-95">W</button>
                <button onClick={() => recordBall(0, BALL_TYPES.WIDE)} className="h-16 rounded-xl bg-slate-900 border border-white/5 text-xs font-black text-slate-400 active:scale-95">WD</button>
              </div>

              <GlassCard>
                {scoring.batters.map((b, i) => b.status === 'playing' && (
                  <div key={i} className={`p-4 flex justify-between border-b border-white/5 ${scoring.activeBatterIdx === i ? 'bg-cyan-500/10' : ''}`}>
                    <span className={`font-bold ${scoring.activeBatterIdx === i ? 'text-cyan-400' : 'text-slate-300'}`}>{b.name}{scoring.activeBatterIdx === i ? '*' : ''}</span>
                    <span className="font-black text-white">{b.runs} ({b.balls})</span>
                  </div>
                ))}
              </GlassCard>
            </motion.div>
          )}

          {view === 'INNINGS_BREAK' && (
            <motion.div key="break" initial={{opacity:0}} animate={{opacity:1}} className="max-w-md mx-auto py-12 px-6 text-center">
              <h2 className="text-3xl font-black text-white mb-6">Innings Complete!</h2>
              <div className="bg-slate-900 p-8 rounded-3xl mb-8 border border-white/10">
                <p className="text-slate-400 uppercase font-bold text-xs mb-2">Target for {bowlTeamName}</p>
                <p className="text-6xl font-black text-cyan-400">{scoring.score + 1}</p>
              </div>
              <Button onClick={() => {
                setGameState(g => ({ ...g, currentInnings: 2, target: scoring.score + 1 }));
                setScoring({ battingTeam: scoring.battingTeam === 1 ? 2 : 1, score: 0, wickets: 0, balls: 0, extras: { wide: 0, noball: 0 }, batters: [], activeBatterIdx: 0 });
                setOpeners({ opener1: "", opener2: "" });
                setOverTimeline([]);
                setView('OPENERS');
              }} className="w-full h-16 text-lg">Start 2nd Innings</Button>
            </motion.div>
          )}

          {view === 'SUMMARY' && (
            <motion.div key="summary" initial={{opacity:0}} animate={{opacity:1}} className="max-w-md mx-auto py-12 px-6 text-center">
              <Trophy className="text-yellow-500 w-20 h-20 mx-auto mb-6" />
              <h2 className="text-4xl font-black text-white mb-2 uppercase">Match Over!</h2>
              <p className="text-cyan-400 font-black text-2xl mb-10">{gameState.winner} Wins!</p>
              <Button onClick={() => window.location.reload()} className="w-full h-14">New Match</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="py-6 border-t border-white/5 text-center bg-slate-950">
        <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em] mb-1">Developed By</p>
        <p className="text-slate-300 font-bold text-sm tracking-tight">Sowjith Anumola</p>
      </footer>
    </div>
  );
}
