import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "./lib/utils";
import { 
  Beaker, RotateCcw, Calculator, LineChart as ChartIcon, 
  Table2, ArrowRight, CheckCircle2, Cylinder, Scale, Hand, Play,
  XCircle, Funnel as FunnelIcon, ArrowLeft
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart
} from "recharts";

// Custom Scoopula Icon
const ScoopulaIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 20L16 8" />
    <path d="M16 8C17 7 19 6 21 5C21.5 4.5 22 5 21.5 5.5C20.5 7.5 19 9 18 10L16 8Z" fill="currentColor" opacity="0.3" />
    <path d="M16 8C17 7 19 6 21 5" />
    <path d="M18 10C19 9 20.5 7.5 21.5 5.5" />
  </svg>
);

type Phase = "setup_solid" | "setup_liquid" | "assemble" | "experiment" | "analysis";
type ReactionState = "waiting" | "tipping" | "reacting" | "finished";

interface TubeData {
  id: number;
  label: string;
  vinegar: number; // mL
  bakingSoda: number; // g
  observation: string;
  reactionState: ReactionState;
  bakingSodaFilled: boolean;
  vinegarFilled: boolean;
}

const DEFAULT_TUBES: TubeData[] = [
  { id: 1, label: "Test Tube 1", vinegar: 0, bakingSoda: 0, observation: "", reactionState: "waiting", bakingSodaFilled: false, vinegarFilled: false },
  { id: 2, label: "Test Tube 2", vinegar: 0, bakingSoda: 0, observation: "", reactionState: "waiting", bakingSodaFilled: false, vinegarFilled: false },
  { id: 3, label: "Test Tube 3", vinegar: 0, bakingSoda: 0, observation: "", reactionState: "waiting", bakingSodaFilled: false, vinegarFilled: false },
  { id: 4, label: "Test Tube 4", vinegar: 0, bakingSoda: 0, observation: "", reactionState: "waiting", bakingSodaFilled: false, vinegarFilled: false },
];

const MOLAR_MASS = { NaHCO3: 84.007, CH3COOH: 60.052, CO2: 44.009, CH3COONa: 82.034, H2O: 18.015 };
const VINEGAR_MOLARITY = 0.833; // ~5% acetic acid
const WEIGH_BOAT_MASS = 2.50;
const MAX_CYLINDER_VOL = 20.0;

function calculateStoichiometry(bakingSodaG: number, vinegarML: number) {
  const molesNaHCO3 = bakingSodaG / MOLAR_MASS.NaHCO3;
  const molesCH3COOH = (vinegarML / 1000) * VINEGAR_MOLARITY;
  
  // Limiting reactant is the one with fewer moles (1:1 ratio)
  const limitingReactant = molesNaHCO3 < molesCH3COOH ? "Baking Soda" : "Vinegar";
  const limitingMoles = Math.min(molesNaHCO3, molesCH3COOH);
  
  const massCO2 = limitingMoles * MOLAR_MASS.CO2;
  const volCO2 = limitingMoles * 22400; // mL at STP
  
  const excessNaHCO3Mass = limitingReactant === "Vinegar" ? (molesNaHCO3 - limitingMoles) * MOLAR_MASS.NaHCO3 : 0;
  const excessCH3COOHMoles = limitingReactant === "Baking Soda" ? molesCH3COOH - limitingMoles : 0;
  
  return { 
    molesNaHCO3, 
    molesCH3COOH, 
    limitingReactant, 
    limitingMoles, 
    massCO2, 
    volCO2, 
    excessNaHCO3Mass, 
    excessCH3COOHMoles 
  };
}

export default function App() {
  const [phase, setPhase] = useState<Phase>("setup_solid");
  const [tubes, setTubes] = useState<TubeData[]>(DEFAULT_TUBES);
  const [selectedTubeId, setSelectedTubeId] = useState<number>(1);
  
  // Interactive Setup States
  const [weighBoatPlaced, setWeighBoatPlaced] = useState<boolean>(false);
  const [bakingSodaMass, setBakingSodaMass] = useState<number>(0);
  const [isTared, setIsTared] = useState<boolean>(false);
  const [isScooping, setIsScooping] = useState<boolean>(false);
  
  const [cylinderVolume, setCylinderVolume] = useState<number>(0);
  const [isPouring, setIsPouring] = useState<boolean>(false);
  const [analysisResults, setAnalysisResults] = useState<Record<number, { excess: string, limiting: string }>>({});
  const [checkedAnswers, setCheckedAnswers] = useState<Record<number, boolean>>({});
  const [showFinalSlide, setShowFinalSlide] = useState(false);
  const [studentName, setStudentName] = useState("");

  const scaleReading = weighBoatPlaced ? (isTared ? bakingSodaMass : bakingSodaMass + WEIGH_BOAT_MASS) : 0;

  const handleReset = () => {
    setPhase("setup_solid");
    setTubes(DEFAULT_TUBES);
    setBakingSodaMass(0);
    setIsTared(false);
    setWeighBoatPlaced(false);
    setCylinderVolume(0);
    setAnalysisResults({});
    setCheckedAnswers({});
    setSelectedTubeId(1);
  };

  const handleAddSolid = (amount: number) => {
    setIsScooping(true);
    setTimeout(() => setIsScooping(false), 300);
    setBakingSodaMass(prev => Number((prev + amount).toFixed(2)));
  };

  const handleAddLiquid = (amount: number) => {
    setIsPouring(true);
    setTimeout(() => setIsPouring(false), 300);
    setCylinderVolume(prev => Math.min(Number((prev + amount).toFixed(1)), MAX_CYLINDER_VOL));
  };

  const fillBalloon = (id: number) => {
    if (bakingSodaMass <= 0) return;
    const finalMass = isTared ? bakingSodaMass : bakingSodaMass + WEIGH_BOAT_MASS;
    setTubes(prev => prev.map(t => t.id === id ? { ...t, bakingSoda: finalMass, bakingSodaFilled: true } : t));
    setBakingSodaMass(0);
  };

  const fillTube = (id: number) => {
    if (cylinderVolume <= 0) return;
    setTubes(prev => prev.map(t => t.id === id ? { ...t, vinegar: cylinderVolume, vinegarFilled: true } : t));
    setCylinderVolume(0);
    if (id < tubes.length) {
      setSelectedTubeId(id + 1);
    }
  };

  const tipBalloon = (id: number) => {
    if (phase !== "experiment") return;
    const tube = tubes.find(t => t.id === id);
    if (!tube || tube.reactionState !== "waiting") return;

    setTubes(prev => prev.map(t => t.id === id ? { ...t, reactionState: "tipping" } : t));
    setTimeout(() => {
      setTubes(prev => prev.map(t => t.id === id ? { ...t, reactionState: "reacting" } : t));
      setTimeout(() => {
        setTubes(prev => prev.map(t => t.id === id ? { ...t, reactionState: "finished" } : t));
      }, 4000);
    }, 1000);
  };

  const allSolidFilled = tubes.every(t => t.bakingSodaFilled);
  const allLiquidFilled = tubes.every(t => t.vinegarFilled);
  const allFinished = tubes.every(t => t.reactionState === "finished");

  const handleTubeChange = (id: number, field: keyof TubeData, value: string | number) => {
    setTubes(prev => prev.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const handleAnalysisSubmit = (id: number, excess: string, limiting: string) => {
    setAnalysisResults(prev => ({ ...prev, [id]: { excess, limiting } }));
    // Reset check status when answer changes
    const newChecked = { ...checkedAnswers };
    delete newChecked[id];
    setCheckedAnswers(newChecked);
  };

  const checkAnswer = (id: number) => {
    const tube = tubes.find(t => t.id === id);
    if (!tube) return;
    
    const stoich = calculateStoichiometry(tube.bakingSoda, tube.vinegar);
    const result = analysisResults[id];
    
    if (!result) return;

    const correctLimiting = stoich.limitingReactant;
    const correctExcess = stoich.limitingReactant === "Baking Soda" ? "Vinegar" : "Baking Soda";

    const isCorrect = result.limiting === correctLimiting && result.excess === correctExcess;
    setCheckedAnswers(prev => ({ ...prev, [id]: isCorrect }));
  };

  const score = Object.values(checkedAnswers).filter(v => v).length;
  const totalQuestions = tubes.length;

  const calculateTotalScore = () => {
    return score * 20; // 20 points per correct tube analysis
  };

  const chartData = useMemo(() => {
    return [...tubes]
      .filter(t => t.vinegarFilled && t.bakingSodaFilled)
      .sort((a, b) => a.vinegar - b.vinegar)
      .map(t => {
        const stoich = calculateStoichiometry(t.bakingSoda, t.vinegar);
        return {
          name: t.label,
          vinegar: t.vinegar,
          co2Mass: Number(stoich.massCO2.toFixed(3)),
          balloonSize: t.observation || "Not recorded"
        };
      });
  }, [tubes]);

  const selectedTube = tubes.find(t => t.id === selectedTubeId) || tubes[0];
  const selectedStoich = calculateStoichiometry(selectedTube.bakingSoda, selectedTube.vinegar);

  if (showFinalSlide) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center py-6 px-4 font-sans">
        <div className="max-w-2xl w-full bg-white p-8 rounded-2xl shadow-xl space-y-6">
          <h1 className="text-3xl font-bold text-slate-800">Experiment Complete!</h1>
          <div className="prose text-slate-600">
            <p><strong>Limiting Reactant (LR):</strong> The reactant that is completely consumed in a chemical reaction and limits the amount of product formed.</p>
            <p><strong>Excess Reactant:</strong> The reactant that remains after the reaction is complete.</p>
            <p>Understanding these concepts is crucial for predicting product yields and optimizing chemical processes.</p>
          </div>
          <div className="text-2xl font-bold text-blue-600">Your Score: {calculateTotalScore()} / 80</div>
          <input 
            type="text" 
            placeholder="Enter your name" 
            value={studentName} 
            onChange={(e) => setStudentName(e.target.value)}
            className="w-full p-3 border rounded-lg"
          />
          <p className="text-sm text-slate-500">Take a screenshot of this screen and post it in Google Classroom.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center py-6 px-4 font-sans">
      <div className="max-w-6xl w-full space-y-4">
        
        {/* Header */}
        <div className="text-center space-y-1 mb-4">
          <h1 className="text-3xl font-bold text-slate-800 flex items-center justify-center gap-3">
            <Beaker className="w-8 h-8 text-blue-600" />
            Conservation of Mass Lab
          </h1>
          <p className="text-slate-600 max-w-2xl mx-auto text-sm">
            Investigate stoichiometry and limiting reactants in a closed system.
          </p>
        </div>

        {/* Interactive Prompt Banner */}
        <div className="bg-slate-800 text-white rounded-xl p-5 shadow-lg relative overflow-hidden border-b-4 border-blue-500">
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-blue-400 font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                {phase === "setup_solid" && <><Scale className="w-4 h-4"/> Step 1: Solid Reactant</>}
                {phase === "setup_liquid" && <><Cylinder className="w-4 h-4"/> Step 2: Liquid Reactant</>}
                {phase === "assemble" && <><FunnelIcon className="w-4 h-4"/> Step 3: Assembly</>}
                {phase === "experiment" && <><Play className="w-4 h-4"/> Step 4: The Reaction</>}
                {phase === "analysis" && <><ChartIcon className="w-4 h-4"/> Experiment Complete</>}
              </div>
              <h2 className="text-lg md:text-xl font-medium text-slate-100">
                {phase === "setup_solid" && "Place a weighing boat on the balance, tare the balance. Mass out NaHCO₃ for each balloon. 3g each for each balloon."}
                {phase === "setup_liquid" && "Select a tube, measure Vinegar (CH₃COOH) in the graduated cylinder, and pour it into the test tube."}
                {phase === "assemble" && "Attach the balloons to the test tubes to create a sealed, closed system."}
                {phase === "experiment" && "Lift each balloon to drop the baking soda into the vinegar and start the reaction."}
                {phase === "analysis" && "Analyze your results. Identify the limiting reactant in each tube."}
              </h2>
            </div>
            
            <div className="shrink-0 flex gap-3">
              {phase !== "setup_solid" && (
                <button onClick={handleReset} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition-colors flex items-center gap-2 text-sm">
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
              )}
              {phase === "setup_solid" && allSolidFilled && (
                <button 
                  onClick={() => {
                    setPhase("setup_liquid");
                    setSelectedTubeId(1);
                  }} 
                  className="px-6 py-2 bg-blue-500 text-white hover:bg-blue-400 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-sm"
                >
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {phase === "setup_liquid" && allLiquidFilled && (
                <button onClick={() => setPhase("assemble")} className="px-6 py-2 bg-blue-500 text-white hover:bg-blue-400 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-sm">
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {phase === "assemble" && (
                <button onClick={() => setPhase("experiment")} className="px-6 py-2 bg-emerald-500 text-white hover:bg-emerald-400 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-sm animate-pulse">
                  Seal System <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
              {phase === "experiment" && allFinished && (
                <button onClick={() => setPhase("analysis")} className="px-6 py-2 bg-purple-500 text-white hover:bg-purple-400 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-sm">
                  Analyze Data <ChartIcon className="w-4 h-4" />
                </button>
              )}
              {phase === "analysis" && (
                <button onClick={() => setShowFinalSlide(true)} className="px-6 py-2 bg-purple-500 text-white hover:bg-purple-400 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-sm">
                  Submit <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Lab Bench */}
        <div className="bg-slate-200/50 p-4 md:p-6 rounded-2xl shadow-inner border border-slate-300 relative overflow-hidden flex flex-col md:flex-row gap-4 md:gap-8 h-auto max-h-[85vh]">
          
          {/* Left Side: Measuring Station */}
          <div className="w-full md:w-1/3 flex flex-col items-center justify-center border-r-0 md:border-r-2 border-slate-300/50 pr-0 md:pr-4">
            <AnimatePresence mode="wait">
              {phase === "setup_solid" && (
                <motion.div key="solid" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="w-full flex flex-col items-center gap-6">
                  <div className="bg-white p-4 rounded-xl shadow-md border border-slate-200 w-full">
                    <div className="text-sm font-bold text-slate-600 mb-3 flex items-center gap-2"><ScoopulaIcon className="w-4 h-4 text-blue-500"/> Measure NaHCO₃</div>
                    
                    {!weighBoatPlaced ? (
                      <button onClick={() => setWeighBoatPlaced(true)} className="w-full py-2 bg-slate-100 text-slate-700 font-bold rounded border border-slate-300 hover:bg-slate-200 transition-all">
                        Place Weighing Boat
                      </button>
                    ) : (
                      <>
                        <div className="flex gap-2 mb-3">
                          <button onClick={() => handleAddSolid(1.0)} className="flex-1 py-2 bg-blue-50 text-blue-700 font-bold rounded border border-blue-200 hover:bg-blue-100 active:scale-95 transition-all">+ 1.0g</button>
                          <button onClick={() => handleAddSolid(0.1)} className="flex-1 py-2 bg-blue-50 text-blue-700 font-bold rounded border border-blue-200 hover:bg-blue-100 active:scale-95 transition-all">+ 0.1g</button>
                        </div>
                        <button onClick={() => { setBakingSodaMass(0); setIsTared(false); setWeighBoatPlaced(false); }} className="w-full py-1 text-xs text-slate-500 hover:text-red-500 transition-colors">Remove Weigh Boat</button>
                      </>
                    )}
                  </div>

                  <div className="relative flex flex-col items-center mt-4">
                    <AnimatePresence>
                      {isScooping && (
                        <motion.div initial={{ opacity: 0, y: -30, rotate: -20 }} animate={{ opacity: 1, y: -10, rotate: 0 }} exit={{ opacity: 0, y: 10 }} className="absolute -top-8 z-30 text-slate-400">
                          <ScoopulaIcon className="w-10 h-10" />
                          <div className="absolute top-6 left-3 w-1.5 h-1.5 bg-white rounded-full shadow-sm animate-ping" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <div className="relative w-24 h-8 mb-1 z-20">
                      {weighBoatPlaced && (
                        <div className="absolute bottom-0 w-full h-6 bg-white/90 border border-slate-300 rounded-b-xl rounded-t-sm overflow-hidden">
                          <div className="absolute bottom-0 w-full bg-slate-100 transition-all duration-300" style={{ height: `${Math.min((bakingSodaMass / 5) * 100, 100)}%` }} />
                        </div>
                      )}
                    </div>
                    <div className="bg-slate-800 w-48 p-3 rounded-lg shadow-xl border-b-4 border-slate-900 z-10">
                      <div className="bg-emerald-900/80 p-2 rounded border border-emerald-800 mb-2 shadow-inner">
                        <div className="font-mono text-2xl text-emerald-400 text-right tracking-wider">{scaleReading.toFixed(2)}<span className="text-sm ml-1">g</span></div>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="text-[10px] text-slate-400 font-bold tracking-widest">OHAUS</div>
                        <button 
                          onClick={() => setIsTared(true)} 
                          disabled={!weighBoatPlaced}
                          className="bg-red-500 disabled:bg-red-800 hover:bg-red-600 text-white text-[10px] font-bold px-3 py-1 rounded shadow active:translate-y-px transition-all"
                        >
                          {'>O/T<'}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {phase === "setup_liquid" && (
                <motion.div key="liquid" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="w-full flex flex-col items-center gap-6">
                  <div className="bg-white p-4 rounded-xl shadow-md border border-slate-200 w-full">
                    <div className="text-sm font-bold text-slate-600 mb-3 flex items-center gap-2"><Cylinder className="w-4 h-4 text-emerald-500"/> Pour Vinegar</div>
                    <div className="flex gap-2 mb-3">
                      <button onClick={() => handleAddLiquid(0.5)} className="flex-1 py-2 bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200 hover:bg-emerald-100 active:scale-95 transition-all">+ 0.5mL</button>
                      <button onClick={() => handleAddLiquid(0.1)} className="flex-1 py-2 bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200 hover:bg-emerald-100 active:scale-95 transition-all">+ 0.1mL</button>
                    </div>
                    <button onClick={() => setCylinderVolume(0)} className="w-full py-1 text-xs text-slate-500 hover:text-red-500 transition-colors">Empty Cylinder</button>
                  </div>

                  <div className="relative flex flex-col items-center mt-4">
                    <AnimatePresence>
                      {isPouring && (
                        <motion.div initial={{ opacity: 0, x: -20, y: -20, rotate: -45 }} animate={{ opacity: 1, x: -10, y: -10, rotate: -90 }} exit={{ opacity: 0, x: -20, y: -20, rotate: -45 }} className="absolute -top-4 -left-6 z-30 text-slate-400">
                          <Beaker className="w-10 h-10" />
                          <div className="absolute top-6 left-8 w-1.5 h-4 bg-amber-100/80 rounded-full animate-pulse" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <div className="w-12 h-40 border-x-2 border-b-2 border-white/60 rounded-b-lg relative bg-white/20 backdrop-blur-sm overflow-hidden z-20 shadow-inner">
                      <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none opacity-40 z-30">
                        {[...Array(10)].map((_, i) => <div key={i} className="w-3 border-b border-slate-500" />)}
                      </div>
                      <div className="absolute bottom-0 w-full bg-amber-100/70 transition-all duration-300 z-10" style={{ height: `${(cylinderVolume / MAX_CYLINDER_VOL) * 100}%` }} />
                    </div>
                    <div className="w-16 h-2 bg-white/80 rounded-full mt-1 z-20 shadow-sm" />
                    <div className="mt-3 font-mono text-xl font-bold text-slate-700 bg-white px-3 py-1 rounded shadow-sm border border-slate-200">
                      {cylinderVolume.toFixed(1)} <span className="text-sm text-slate-500">mL</span>
                    </div>
                  </div>
                </motion.div>
              )}
              
              {(phase === "assemble" || phase === "experiment" || phase === "analysis") && (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full h-full flex items-center justify-center text-slate-400 text-sm font-medium text-center px-4">
                  Measuring complete.<br/>Focus on the reaction system.
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Side: Main Experiment Rack */}
          <div className="w-full md:w-2/3 flex flex-col items-center justify-end relative">
            
            {/* The Tubes */}
            <div className="flex justify-center gap-2 sm:gap-4 items-end h-[240px] md:h-[320px] relative z-20 pb-2">
              {tubes.map((tube) => (
                <div key={tube.id} className="flex flex-col items-center">
                  <InteractiveTestTube
                    key={tube.id}
                    tube={tube}
                    phase={phase}
                    isSelected={tube.id === selectedTubeId}
                    onSelect={() => {
                      if (phase === "setup_liquid") {
                        const previousTubesFilled = tubes.filter(t => t.id < tube.id).every(t => t.vinegarFilled);
                        if (!previousTubesFilled) return;
                      }
                      setSelectedTubeId(tube.id);
                    }}
                    stoich={calculateStoichiometry(tube.bakingSoda, tube.vinegar)}
                    bakingSodaMass={bakingSodaMass}
                    cylinderVolume={cylinderVolume}
                    onFillBalloon={() => fillBalloon(tube.id)}
                    onFillTube={() => fillTube(tube.id)}
                    onTip={() => tipBalloon(tube.id)}
                  />
                  {phase === "analysis" && (
                    <div className="mt-4 flex flex-col gap-2 bg-white/50 p-2 rounded-lg border border-slate-200 shadow-sm">
                      <div className="text-[10px] font-bold text-slate-500 uppercase text-center mb-1">Identify Reactants</div>
                      <select 
                        value={analysisResults[tube.id]?.excess || ""}
                        onChange={(e) => handleAnalysisSubmit(tube.id, e.target.value, analysisResults[tube.id]?.limiting || "")} 
                        className={cn("text-xs p-1.5 border-2 rounded-md w-full font-bold transition-all", 
                          analysisResults[tube.id]?.excess ? "border-orange-300 bg-orange-50 text-orange-800" : "border-slate-200 bg-white text-slate-400",
                          checkedAnswers[tube.id] === true && "bg-emerald-50 border-emerald-400 text-emerald-800", 
                          checkedAnswers[tube.id] === false && "bg-red-50 border-red-400 text-red-800"
                        )}
                        disabled={checkedAnswers[tube.id] === true}
                      >
                        <option value="">Which is Excess?</option>
                        <option value="Baking Soda">Baking Soda</option>
                        <option value="Vinegar">Vinegar</option>
                      </select>
                      <select 
                        value={analysisResults[tube.id]?.limiting || ""}
                        onChange={(e) => handleAnalysisSubmit(tube.id, analysisResults[tube.id]?.excess || "", e.target.value)} 
                        className={cn("text-xs p-1.5 border-2 rounded-md w-full font-bold transition-all", 
                          analysisResults[tube.id]?.limiting ? "border-purple-300 bg-purple-50 text-purple-800" : "border-slate-200 bg-white text-slate-400",
                          checkedAnswers[tube.id] === true && "bg-emerald-50 border-emerald-400 text-emerald-800", 
                          checkedAnswers[tube.id] === false && "bg-red-50 border-red-400 text-red-800"
                        )}
                        disabled={checkedAnswers[tube.id] === true}
                      >
                        <option value="">Which is Limiting?</option>
                        <option value="Baking Soda">Baking Soda</option>
                        <option value="Vinegar">Vinegar</option>
                      </select>
                      
                      <div className="flex gap-1 w-full">
                        {checkedAnswers[tube.id] === undefined ? (
                          <button 
                            onClick={() => checkAnswer(tube.id)}
                            className="text-[10px] bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600 transition-colors w-full font-bold"
                          >
                            Check
                          </button>
                        ) : checkedAnswers[tube.id] === true ? (
                          <div className="text-[10px] text-emerald-600 font-bold flex items-center gap-1 justify-center w-full bg-emerald-50 py-1 rounded">
                            <CheckCircle2 className="w-3 h-3" /> Correct
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1 w-full">
                            <div className="text-[10px] text-red-600 font-bold flex items-center gap-1 justify-center bg-red-50 py-1 rounded">
                              <XCircle className="w-3 h-3" /> Incorrect
                            </div>
                            <button 
                              onClick={() => setCheckedAnswers(prev => {
                                const next = { ...prev };
                                delete next[tube.id];
                                return next;
                              })}
                              className="text-[10px] bg-slate-500 text-white px-2 py-1 rounded hover:bg-slate-600 transition-colors font-bold"
                            >
                              Try Again
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* The Rack Base (Only show when tubes are present) */}
            {phase !== "setup_solid" && (
              <div className="w-full max-w-md h-6 bg-amber-700/80 rounded-t-sm border-b-4 border-amber-900 shadow-md relative z-10 flex justify-around px-4">
                 {/* Rack holes visual */}
                 {[...Array(4)].map((_, i) => <div key={i} className="w-12 h-2 bg-amber-900/50 rounded-full mt-1" />)}
              </div>
            )}
            {phase === "setup_solid" && (
              <div className="w-full max-w-md h-6 border-b-4 border-transparent relative z-10"></div>
            )}

          </div>
        </div>

        {/* Analysis Section */}
        {(phase === "experiment" || phase === "analysis") && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <div className="flex items-center gap-2 mb-4">
                <Table2 className="w-5 h-5 text-blue-500" />
                <h2 className="text-lg font-bold text-slate-800">Data Log</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Trial</th>
                      <th className="px-3 py-2">NaHCO₃ (g)</th>
                      <th className="px-3 py-2">Vinegar (mL)</th>
                      <th className="px-3 py-2">Observation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tubes.map((tube) => (
                      <tr key={tube.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                        <td className="px-3 py-2 font-medium text-slate-700">{tube.label}</td>
                        <td className="px-3 py-2 font-mono">{tube.bakingSoda.toFixed(1)}</td>
                        <td className="px-3 py-2 font-mono">{tube.vinegar.toFixed(1)}</td>
                        <td className="px-3 py-2">
                          <input 
                            type="text" placeholder="Balloon size..." value={tube.observation}
                            onChange={(e) => handleTubeChange(tube.id, 'observation', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <div className="flex items-center gap-2 mb-4">
                <ChartIcon className="w-5 h-5 text-emerald-500" />
                <h2 className="text-lg font-bold text-slate-800">Theoretical CO₂ Yield</h2>
              </div>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="vinegar" type="number" tick={{fontSize: 12}} />
                    <YAxis tick={{fontSize: 12}} />
                    <Tooltip formatter={(value: number) => [`${value} g`, 'CO₂ Yield']} labelFormatter={(label) => `${label} mL Vinegar`} />
                    <Line type="monotone" dataKey="co2Mass" stroke="#10b981" strokeWidth={2} dot={{ r: 4, fill: "#10b981", strokeWidth: 2, stroke: "#fff" }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>
        )}

        {/* Stoichiometry Calculator */}
        {phase === "analysis" && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-purple-500" />
                <h2 className="text-lg font-bold text-slate-800">Stoichiometry Analysis</h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-sm font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
                  Score: {score} / {totalQuestions}
                </div>
                <select 
                  value={selectedTubeId} onChange={(e) => setSelectedTubeId(Number(e.target.value))}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {tubes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-3">
                <h3 className="font-bold text-slate-700 text-sm border-b pb-1">1. Convert to Moles</h3>
                <div className="bg-slate-50 p-3 rounded border border-slate-100 text-xs space-y-2">
                  <div>
                    <div className="font-semibold text-slate-600">NaHCO₃</div>
                    <div className="font-mono text-slate-500">{selectedTube.bakingSoda}g / {MOLAR_MASS.NaHCO3} = <span className="font-bold text-purple-600">{selectedStoich.molesNaHCO3.toFixed(4)} mol</span></div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-600">CH₃COOH</div>
                    <div className="font-mono text-slate-500">({selectedTube.vinegar}mL/1000) × {VINEGAR_MOLARITY}M = <span className="font-bold text-purple-600">{selectedStoich.molesCH3COOH.toFixed(4)} mol</span></div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-slate-700 text-sm border-b pb-1">2. Limiting Reactant</h3>
                <div className="bg-slate-50 p-3 rounded border border-slate-100 text-xs">
                  <p className="text-slate-500 mb-2">1:1 ratio. The smaller value limits.</p>
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center justify-between p-2 bg-purple-50 rounded-lg border border-purple-100">
                      <span className="text-[10px] font-bold text-purple-800 uppercase tracking-wider">Limiting</span>
                      <span className="px-2 py-0.5 bg-purple-600 text-white rounded text-[10px] font-black uppercase">
                        {selectedStoich.limitingReactant}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-orange-50 rounded-lg border border-orange-100">
                      <span className="text-[10px] font-bold text-orange-800 uppercase tracking-wider">Excess</span>
                      <span className="px-2 py-0.5 bg-orange-600 text-white rounded text-[10px] font-black uppercase">
                        {selectedStoich.limitingReactant === "Baking Soda" ? "Vinegar" : "Baking Soda"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-slate-700 text-sm border-b pb-1">3. Theoretical Yield</h3>
                <div className="bg-slate-50 p-3 rounded border border-slate-100 text-xs space-y-2">
                  <div>
                    <div className="font-semibold text-slate-600">CO₂ Produced</div>
                    <div className="font-bold text-emerald-600 text-base">{selectedStoich.massCO2.toFixed(3)} g</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-600">Excess Remaining</div>
                    {selectedStoich.limitingReactant === "Vinegar" ? (
                      <div className="text-slate-500"><span className="font-bold">{selectedStoich.excessNaHCO3Mass.toFixed(2)} g</span> Baking Soda</div>
                    ) : (
                      <div className="text-slate-500"><span className="font-bold">{selectedStoich.excessCH3COOHMoles.toFixed(4)} mol</span> Vinegar</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Footer Attribution */}
        <footer className="mt-12 pt-6 border-t border-slate-200 text-center text-slate-400 text-[10px] pb-8">
          <p>Designed by Mr. Keith Chapman &copy; 2026 | Designed using Google AI Studio</p>
        </footer>

      </div>
    </div>
  );
}

interface InteractiveTestTubeProps {
  key?: string | number;
  tube: TubeData;
  phase: Phase;
  isSelected: boolean;
  onSelect: () => void;
  stoich: ReturnType<typeof calculateStoichiometry>;
  bakingSodaMass: number;
  cylinderVolume: number;
  onFillBalloon: () => void;
  onFillTube: () => void;
  onTip: () => void;
}

function InteractiveTestTube({ tube, phase, isSelected, onSelect, stoich, bakingSodaMass, cylinderVolume, onFillBalloon, onFillTube, onTip }: InteractiveTestTubeProps) {
  const maxVisualVolCO2 = 100; 
  const maxRadius = 55;
  const radiusRatio = stoich.volCO2 > 0 ? Math.pow(Math.min(stoich.volCO2, maxVisualVolCO2 * 2) / maxVisualVolCO2, 1 / 3) : 0;
  const finalWidth = Math.max(28, maxRadius * radiusRatio * 2);
  const finalHeight = Math.max(40, maxRadius * radiusRatio * 2.2);
  
  const maxLiquidHeight = 70;
  const maxVinegarInput = 20.0;
  const liquidHeight = tube.vinegar > 0 ? Math.min((tube.vinegar / maxVinegarInput) * maxLiquidHeight + 10, 80) : 0;

  const showTube = phase !== "setup_solid";
  const showBalloon = phase !== "setup_liquid";

  const [isFillingBalloon, setIsFillingBalloon] = useState(false);

  const handleFillBalloon = () => {
    setIsFillingBalloon(true);
    setTimeout(() => {
      setIsFillingBalloon(false);
      onFillBalloon();
    }, 1000);
  };

  let balloonRotate = 0;
  if (phase === "setup_solid") {
    // For setup, we want the neck at the top so we can "pour" into it
    balloonRotate = 180; 
  } else if (phase === "assemble" || phase === "experiment" || phase === "analysis") {
    // 180 degrees for hanging straight down (neck at top), 0 for upright (neck at bottom)
    // IMPORTANT: Flip to 0 during tipping so it faces the tube and powder falls DOWN
    balloonRotate = (tube.reactionState === "waiting") ? 180 : 0;
  }

  let balloonY = 0;
  if (phase === "setup_solid") {
    // Adjust Y so it sits nicely on the scale when "flipped" (neck at top)
    balloonY = -100;
  } else if (phase === "assemble" || phase === "experiment" || phase === "analysis") {
    balloonY = 0;
  }

  return (
    <div 
      className={cn("flex flex-col items-center justify-end relative w-16 sm:w-20 group h-full cursor-pointer transition-all", isSelected && (phase === "setup_solid" || phase === "setup_liquid") ? "scale-110" : "hover:scale-105")}
      onClick={() => {
        if (phase === "setup_solid" || phase === "setup_liquid") {
          onSelect();
        }
      }}
    >
      
      {/* Selection Indicator */}
      {(phase === "setup_solid" || phase === "setup_liquid") && isSelected && (
        <div className="absolute -bottom-6 w-full flex justify-center">
          <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" />
        </div>
      )}

      {/* Action Buttons */}
      {phase === "setup_solid" && isSelected && !tube.bakingSodaFilled && bakingSodaMass > 0 && !isFillingBalloon && (
        <button onClick={(e) => { e.stopPropagation(); handleFillBalloon(); }} className="absolute top-10 z-50 bg-blue-500 text-white px-2 py-1 rounded text-[10px] font-bold shadow hover:bg-blue-600 transition-all flex items-center gap-1 whitespace-nowrap">
          <FunnelIcon className="w-3 h-3" /> Add {bakingSodaMass}g
        </button>
      )}
      {phase === "setup_liquid" && isSelected && !tube.vinegarFilled && cylinderVolume > 0 && (
        <button onClick={(e) => { e.stopPropagation(); onFillTube(); }} className="absolute top-1/2 -translate-y-1/2 z-50 bg-emerald-500 text-white px-2 py-1 rounded text-[10px] font-bold shadow hover:bg-emerald-600 transition-all flex items-center gap-1 whitespace-nowrap">
          <Cylinder className="w-3 h-3" /> Add {cylinderVolume}mL
        </button>
      )}
      {phase === "experiment" && tube.reactionState === "waiting" && (
        <button onClick={(e) => { e.stopPropagation(); onTip(); }} className="absolute -top-12 z-50 bg-purple-500 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-lg hover:bg-purple-600 hover:scale-105 transition-all flex items-center gap-1 animate-bounce">
          <Hand className="w-3 h-3" /> Lift
        </button>
      )}

      {/* Funnel Animation */}
      <AnimatePresence>
        {isFillingBalloon && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute z-40 text-slate-400"
            style={{ bottom: 140 }}
          >
            <FunnelIcon className="w-10 h-10 text-blue-400" />
            <div className="absolute top-8 left-1/2 -translate-x-1/2 w-1.5 h-8 bg-white rounded-full animate-pulse" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Balloon Container */}
      {showBalloon && (
        <div className="relative w-full flex justify-center z-20 h-0">
          <motion.div
            className="absolute bottom-0 flex flex-col-reverse items-center origin-bottom"
            initial={false}
            animate={{ rotate: balloonRotate, y: balloonY }}
            transition={{ duration: 0.6, type: "spring", bounce: 0.3 }}
          >
            {/* Balloon Neck (First in flex-col-reverse = Bottom) */}
            <motion.div className={cn("w-10 h-3 border-x-2 z-20 relative transition-colors duration-500", tube.bakingSodaFilled ? "bg-red-500 border-red-600" : "bg-red-300 border-red-400")} transition={{ duration: tube.reactionState === "reacting" ? 3 : 0.5 }}>
              {tube.reactionState === "tipping" && (
                <motion.div
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-3 bg-white opacity-0 z-30"
                  initial={{ height: 0, y: 0, opacity: 0 }}
                  animate={{ height: [0, 60, 0], y: [0, 0, 60], opacity: [0, 0.9, 0] }}
                  transition={{ duration: 0.8, times: [0, 0.5, 1], delay: 0.3 }}
                />
              )}
            </motion.div>

            {/* Balloon Body (Second in flex-col-reverse = Top) */}
            <motion.div
              className={cn("border-2 opacity-95 relative overflow-hidden shadow-inner flex items-center justify-center transition-colors duration-500", tube.bakingSodaFilled ? "bg-red-500 border-red-600" : "bg-red-300 border-red-400")}
              initial={false}
              animate={{
                width: tube.reactionState === "waiting" || tube.reactionState === "tipping" || phase === "setup_solid" || phase === "assemble" ? 15 : finalWidth,
                height: tube.reactionState === "waiting" || tube.reactionState === "tipping" || phase === "setup_solid" || phase === "assemble" ? 20 : finalHeight,
                borderRadius: tube.reactionState === "waiting" || tube.reactionState === "tipping" || phase === "setup_solid" || phase === "assemble" ? "50% 50% 50% 50% / 60% 60% 40% 40%" : "50% 50% 50% 50% / 50% 50% 50% 50%",
              }}
              transition={{ duration: tube.reactionState === "reacting" ? 3 : 0.5 }}
            >
              <div className="absolute top-1 left-1 w-1/3 h-1/4 bg-white/30 rounded-full blur-[2px]" />
              {tube.bakingSodaFilled && (tube.reactionState === "waiting" || tube.reactionState === "tipping") && (
                <>
                  <div className={cn("absolute w-full h-1/2 bg-white/90 transition-all duration-500", balloonRotate === 0 ? "bottom-0 rounded-b-full opacity-0" : "top-0 rounded-t-full opacity-100")} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center z-30">
                    <motion.div 
                      className="text-white font-black text-[8px] uppercase leading-none drop-shadow-md"
                      animate={{ rotate: -balloonRotate, opacity: tube.reactionState === "tipping" ? 0 : 1 }}
                    >
                      Baking Soda
                    </motion.div>
                    <motion.div 
                      className="text-white font-bold text-[10px] drop-shadow-md"
                      animate={{ rotate: -balloonRotate, opacity: tube.reactionState === "tipping" ? 0 : 1 }}
                    >
                      {tube.bakingSoda.toFixed(1)}g
                    </motion.div>
                  </div>
                </>
              )}
              {tube.reactionState === "finished" && stoich.massCO2 > 0 && (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  transition={{ delay: 0.5 }} 
                  className="text-white font-bold text-[10px] drop-shadow-md z-30"
                  style={{ rotate: -balloonRotate }}
                >
                  {stoich.massCO2.toFixed(2)} (g)
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        </div>
      )}

      {/* Test Tube */}
      {showTube && (
        <div className="relative flex items-center">
          <div className="w-10 h-32 border-2 border-t-0 border-white/60 rounded-b-full relative overflow-hidden bg-white/10 backdrop-blur-sm shadow-sm z-10">
            {/* Liquid */}
            <motion.div 
              className="absolute bottom-0 w-full"
              initial={false}
              animate={{ 
                height: tube.reactionState === "reacting" ? liquidHeight + 10 : liquidHeight,
                backgroundColor: tube.reactionState === "reacting" ? "rgba(254, 240, 138, 0.8)" : "rgba(254, 240, 138, 0.4)"
              }}
              transition={{ duration: 2 }}
            >
              {/* Bubbles */}
              {tube.reactionState === "reacting" && tube.vinegar > 0 && tube.bakingSoda > 0 && (
                <div className="absolute inset-0 overflow-hidden">
                  {[...Array(12)].map((_, i) => (
                    <motion.div key={i} className="absolute bottom-0 w-1 h-1 bg-white rounded-full opacity-80" initial={{ y: 0, x: Math.random() * 30 }} animate={{ y: -100 }} transition={{ duration: 0.4 + Math.random(), repeat: Infinity, delay: Math.random() * 0.5 }} />
                  ))}
                </div>
              )}
            </motion.div>
            
            {/* Excess Baking Soda */}
            {tube.reactionState === "finished" && stoich.excessNaHCO3Mass > 0 && (
              <motion.div 
                className="absolute bottom-0 w-full bg-white border-t-2 border-slate-300 rounded-b-full z-15 flex flex-col items-center justify-center shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)]" 
                initial={{ height: 0 }} 
                animate={{ height: Math.min(stoich.excessNaHCO3Mass * 10, 45) }} 
                transition={{ duration: 1 }}
                style={{
                  backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
                  backgroundSize: '4px 4px'
                }}
              >
                <div className="text-[9px] font-black text-slate-800 uppercase tracking-tighter leading-none drop-shadow-sm">Excess</div>
                <div className="text-[8px] font-bold text-slate-500 leading-none">{stoich.excessNaHCO3Mass.toFixed(2)}g</div>
              </motion.div>
            )}
            <div className="absolute inset-y-1 left-1 w-1 rounded-full bg-white/50" />
          </div>

          {/* Excess Indicators (Arrows) */}
          <AnimatePresence>
            {tube.reactionState === "finished" && (
              <>
                {stoich.excessNaHCO3Mass > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="absolute left-12 bottom-2 flex items-center gap-1 z-50 pointer-events-none"
                  >
                    <ArrowLeft className="w-5 h-5 text-orange-600 animate-pulse" />
                    <div className="bg-orange-600 text-white text-[10px] font-black px-2 py-1 rounded shadow-lg whitespace-nowrap uppercase tracking-widest">
                      Excess Baking Soda
                    </div>
                  </motion.div>
                )}
                {stoich.excessCH3COOHMoles > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="absolute left-12 flex items-center gap-1 z-50 pointer-events-none"
                    style={{ bottom: `${liquidHeight}%` }}
                  >
                    <ArrowLeft className="w-5 h-5 text-blue-600 animate-pulse" />
                    <div className="bg-blue-600 text-white text-[10px] font-black px-2 py-1 rounded shadow-lg whitespace-nowrap uppercase tracking-widest">
                      Excess Vinegar
                    </div>
                  </motion.div>
                )}
              </>
            )}
          </AnimatePresence>
        </div>
      )}
      
      {/* Labels */}
      <div className="mt-4 text-center w-full whitespace-nowrap">
        <div className="font-bold text-slate-700 text-xs flex items-center justify-center gap-1">
          {phase === "setup_solid" ? tube.label.replace("Test Tube", "Balloon") : tube.label}
          {tube.reactionState === "finished" && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
        </div>
        {phase === "setup_solid" ? (
          <div className={cn("text-[10px] transition-colors", tube.bakingSodaFilled ? "text-blue-600" : "text-slate-400")}>
            {tube.bakingSoda.toFixed(1)} (g)
          </div>
        ) : (
          <div className={cn("text-[10px] font-medium transition-colors", tube.vinegarFilled ? "text-emerald-600" : "text-slate-400")}>
            {tube.vinegar.toFixed(1)} mL
          </div>
        )}
      </div>
    </div>
  );
}
