import { useEffect, useState, FormEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, 
  Clock, 
  ChevronRight, 
  Zap, 
  LayoutDashboard, 
  UserPlus, 
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2
} from "lucide-react";
import { UI_TEXT } from "./constants";
import { Attendee, Shift } from "./types";

export default function App() {
  const [view, setView] = useState<"public" | "backstage">("public");
  const [accessCode, setAccessCode] = useState("");
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [selectedShiftId, setSelectedShiftId] = useState("");
  const [guests, setGuests] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [capacityError, setCapacityError] = useState(false);

  useEffect(() => {
    fetchShifts();
    if (isAuthorized) fetchAttendees();
  }, [isAuthorized]);

  const fetchShifts = async () => {
    try {
      const res = await fetch("/api/shifts");
      if (!res.ok) throw new Error("Failed to fetch shifts");
      const data = await res.json();
      setShifts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendees = async () => {
    try {
      const res = await fetch("/api/attendees", {
        headers: { "x-access-code": accessCode }
      });
      if (!res.ok) throw new Error("Not authorized");
      const data = await res.json();
      setAttendees(data);
    } catch (err) {
      setIsAuthorized(false);
      setAccessCode("");
    }
  };

  // Helper for initial data fetch
  const fetchData = async () => {
    try {
      setLoading(true);
      const shiftsRes = await fetch("/api/shifts");
      const shiftsData = await shiftsRes.json();
      setShifts(shiftsData);
      
      if (isAuthorized) {
        const attendeesRes = await fetch("/api/attendees", {
          headers: { "x-access-code": accessCode }
        });
        const attendeesData = await attendeesRes.json();
        setAttendees(attendeesData);
      }
    } catch (err) {
      setError("Connection error.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e?: FormEvent, manualData?: { name: string, shiftId: string, guests: number }) => {
    if (e) e.preventDefault();
    setCapacityError(false);
    
    const regGuests = manualData ? manualData.guests : (guests ?? 0);
    const regShiftId = manualData ? manualData.shiftId : selectedShiftId;
    const regName = manualData ? manualData.name : name;

    if (!regName || !regShiftId) return;

    // Check capacity locally for instant feedback if not manual data
    if (!manualData) {
      const shift = shifts.find(s => s.id === regShiftId);
      if (shift && (shift.currentCount + 1 + regGuests > shift.limit)) {
        setCapacityError(true);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: regName, shiftId: regShiftId, guests: regGuests })
      });

      if (!res.ok) {
        const errorData = await res.json();
        if (errorData.error && errorData.error.includes("limit reached")) {
          setCapacityError(true);
        }
        throw new Error(errorData.error || "Failed to register");
      }

      await fetchData();
      if (!manualData) {
        setSubmitted(true);
        setName("");
        setSelectedShiftId("");
        setGuests(null);
      }
    } catch (err) {
      if (!capacityError) {
        alert(err instanceof Error ? err.message : "Registration failed");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetSystem = async () => {
    if (!confirm("Are you sure you want to reset all sign-ups?")) return;
    await fetch("/api/admin/reset", { 
      method: "POST",
      headers: { "x-access-code": accessCode }
    });
    fetchData();
  };

  const verifyAccess = (e: FormEvent) => {
    e.preventDefault();
    if (accessCode === "118") {
      setIsAuthorized(true);
      setView("backstage");
    } else {
      alert("Invalid access code.");
    }
  };

  const exportToCSV = () => {
    if (!attendees.length) return;
    
    const headers = ["Name", "Shift", "Plus Guests", "Total People", "Timestamp"];
    const rows = attendees.map(p => {
      const shiftName = shifts.find(s => s.id === p.shiftId)?.name || p.shiftId;
      return [
        p.name,
        shiftName,
        p.guests,
        p.guests + 1,
        new Date(p.timestamp).toLocaleString()
      ];
    });

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `registrations_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading && !shifts.length) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        >
          <RefreshCw className="w-8 h-8 text-neutral-400" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 selection:bg-indigo-100 font-sans">
      <AnimatePresence mode="wait">
        {view === "public" ? (
          <div className="min-h-screen flex items-center justify-center p-6">
            <div className="w-full max-w-xl bg-white border-2 border-slate-200 p-8 lg:p-12 shadow-2xl relative">
              {/* Hidden Admin Entry: Click Logo 5 times */}
              <div 
                className="absolute top-4 right-4 text-[10px] text-slate-100 hover:text-slate-200 cursor-pointer select-none"
                onDoubleClick={() => setView("backstage")}
              >
                {UI_TEXT.ADMIN_LINK}
              </div>
              
              <PublicView 
                shifts={shifts}
                isSubmitting={isSubmitting}
                submitted={submitted}
                name={name}
                setName={setName}
                selectedShiftId={selectedShiftId}
                setSelectedShiftId={setSelectedShiftId}
                guests={guests}
                setGuests={setGuests}
                capacityError={capacityError}
                setCapacityError={setCapacityError}
                onSubmit={handleRegister}
                onReset={() => { setSubmitted(false); setCapacityError(false); }}
              />
            </div>
          </div>
        ) : !isAuthorized ? (
          <div className="min-h-screen flex items-center justify-center p-6 bg-slate-900">
            <motion.form 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onSubmit={verifyAccess}
              className="bg-white p-8 border-4 border-indigo-600 w-full max-w-sm text-center"
            >
              <h2 className="text-xl font-black uppercase tracking-tight mb-4">{UI_TEXT.ACCESS_TITLE}</h2>
              <input 
                type="password" 
                placeholder={UI_TEXT.ACCESS_PLACEHOLDER} 
                value={accessCode}
                onChange={e => setAccessCode(e.target.value)}
                autoFocus
                className="w-full px-4 py-3 border-2 border-slate-100 mb-4 text-center text-2xl font-black focus:border-indigo-600 outline-none"
              />
              <div className="flex gap-2">
                <button 
                  type="button"
                  onClick={() => setView("public")}
                  className="flex-1 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-slate-900"
                >
                  {UI_TEXT.ACCESS_CANCEL}
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-3 bg-slate-900 text-white text-[10px] font-bold uppercase tracking-widest"
                >
                  {UI_TEXT.ACCESS_VERIFY}
                </button>
              </div>
            </motion.form>
          </div>
        ) : (
          <div className="min-h-screen bg-slate-100 p-6 lg:p-12 overflow-y-auto">
            <div className="max-w-7xl mx-auto">
              <div className="mb-6 flex justify-between items-center">
                <button 
                  onClick={() => { setView("public"); setIsAuthorized(false); setAccessCode(""); }}
                  className="text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-slate-900"
                >
                  {UI_TEXT.BACK_TO_PUBLIC}
                </button>
                <button 
                  onClick={exportToCSV}
                  className="bg-emerald-600 text-white px-4 py-2 text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-700 shadow-md"
                >
                  {UI_TEXT.EXPORT_BUTTON}
                </button>
              </div>
              <BackstageView 
                shifts={shifts}
                attendees={attendees}
                accessCode={accessCode}
                onRefresh={fetchData}
              />
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PublicView({ 
  shifts, 
  isSubmitting, 
  submitted,
  name, setName,
  selectedShiftId, setSelectedShiftId,
  guests, setGuests,
  capacityError, setCapacityError,
  onSubmit,
  onReset
}: any) {
  if (submitted) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="h-full flex flex-col items-center justify-center text-center py-12"
      >
        <div className="w-20 h-20 bg-emerald-50 rounded-none border-2 border-emerald-500 flex items-center justify-center mx-auto mb-6 text-emerald-600">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h2 className="text-4xl font-black text-[#3e00ff] tracking-tight leading-none mb-3 uppercase whitespace-pre-line">{UI_TEXT.SUCCESS_TITLE}</h2>
        <p className="text-slate-500 mb-8 font-medium">{UI_TEXT.SUCCESS_MESSAGE}</p>
        <button 
          onClick={onReset}
          className="w-full max-w-sm py-5 bg-[#3e00ff] text-white font-bold uppercase tracking-widest text-sm hover:bg-[#3e00ff]/90 transition-all active:scale-95"
        >
          {UI_TEXT.SUCCESS_BUTTON}
        </button>
      </motion.div>
    );
  }

  return (
    <div className="max-w-xl mx-auto lg:mx-0">
      <header className="mb-10">
        {UI_TEXT.HERO_IMAGE_URL && (
          <motion.img 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            src={UI_TEXT.HERO_IMAGE_URL} 
            alt="Event Logo" 
            className="w-full h-auto max-h-24 object-contain mb-8"
          />
        )}
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#3e00ff] mb-2">{UI_TEXT.PUBLIC_LABEL}</div>
        <h1 className="text-4xl font-black text-[#3e00ff] tracking-tight leading-none uppercase">{UI_TEXT.EVENT_TITLE_TOP}<br/><span className="text-[#3e00ff] text-2xl">{UI_TEXT.EVENT_TITLE_BOTTOM}</span></h1>
        {UI_TEXT.EVENT_DATE && (
          <p className="text-[#3e00ff] text-[10px] font-black uppercase tracking-[0.2em] mt-3">
            {UI_TEXT.EVENT_DATE}
          </p>
        )}
      </header>

      <form onSubmit={onSubmit} className="space-y-10">
        {/* Name Input */}
        <section>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">
            {UI_TEXT.NAME_LABEL}
          </label>
          <input 
            type="text" 
            required
            placeholder={UI_TEXT.NAME_PLACEHOLDER}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-5 py-4 border-2 border-slate-100 rounded-none focus:outline-none focus:border-[#3e00ff] text-[#3e00ff] bg-slate-50 font-medium transition-colors"
          />
        </section>

        {/* Shift Selection */}
        <section>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">
            {UI_TEXT.SHIFT_LABEL}
          </label>
          <div className="grid grid-cols-1 gap-3">
            {shifts.map((shift: Shift) => {
              const isFull = shift.currentCount >= shift.limit;
              const isSelected = selectedShiftId === shift.id;
              
              return (
                <button
                  key={shift.id}
                  type="button"
                  disabled={isFull && !isSelected}
                  onClick={() => {
                    setSelectedShiftId(shift.id);
                    setCapacityError(false);
                  }}
                  className={`
                    group relative flex items-center justify-between p-5 border-2 transition-all duration-200
                    ${isSelected 
                      ? "border-[#3e00ff] bg-[#3e00ff]/5" 
                      : isFull ? "border-slate-50 bg-slate-50 opacity-40 grayscale cursor-not-allowed" : "border-slate-100 bg-white hover:border-slate-300 cursor-pointer"
                    }
                  `}
                >
                  <div className="text-left">
                    <div className={`font-bold leading-tight ${isSelected ? "text-[#3e00ff]" : isFull ? "text-slate-400" : "text-[#3e00ff]"}`}>{shift.name}</div>
                    <div className="text-xs text-slate-500 font-medium mt-1">
                      {isFull ? <span className="text-[#ff0000] font-black uppercase text-[10px] tracking-widest">{UI_TEXT.SHIFT_FULL}</span> : `${shift.limit - shift.currentCount} ${UI_TEXT.SPOTS_REMAINING}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-black text-lg ${isFull ? "text-slate-300" : isSelected ? "text-[#3e00ff]" : "text-slate-300"}`}>
                      {shift.limit - shift.currentCount}/{shift.limit}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">
                      {isFull ? "" : "Disponibles"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Guests Selection */}
        <section>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">
            {UI_TEXT.GUESTS_LABEL}
          </label>
          <div className="flex gap-2">
            {UI_TEXT.GUEST_OPTIONS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setGuests(num - 1); // Store as additional guests
                  setCapacityError(false);
                }}
                className={`
                  flex-1 py-3 border-2 font-bold transition-all text-sm
                  ${guests === (num - 1) 
                    ? "border-[#3e00ff] bg-[#3e00ff] text-white" 
                    : "border-slate-100 hover:bg-slate-50 text-slate-400"
                  }
                `}
              >
                {num}
              </button>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          <AnimatePresence>
            {(!name || !selectedShiftId || guests === null) && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest border-2 border-slate-100 p-3 bg-slate-50"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {UI_TEXT.VALIDATION_PREFIX} 
                  {[
                    !name ? UI_TEXT.VALIDATION_NAME : null,
                    !selectedShiftId ? UI_TEXT.VALIDATION_SHIFT : null,
                    guests === null ? UI_TEXT.VALIDATION_GUESTS : null
                  ].filter(Boolean).join(", ")}
                </span>
              </motion.div>
            )}
            
            {capacityError && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-2 text-[#ff0000] text-[10px] font-black uppercase tracking-widest border-2 border-[#ff0000]/20 p-4 bg-[#ff0000]/5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{UI_TEXT.ERROR_CAPACITY}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <button 
            type="submit"
            disabled={isSubmitting || !name || !selectedShiftId || guests === null}
            className={`
              w-full py-5 bg-[#3e00ff] text-white font-bold uppercase tracking-widest text-sm transition-colors
              ${!name || !selectedShiftId || guests === null
                ? "opacity-50 cursor-not-allowed" 
                : "hover:bg-[#3e00ff]/90 shadow-lg shadow-[#3e00ff]/20"
              }
            `}
          >
            {isSubmitting ? (
              <RefreshCw className="w-5 h-5 animate-spin mx-auto" />
            ) : (
              UI_TEXT.SUBMIT_BUTTON
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

function BackstageView({ shifts, attendees, accessCode, onRefresh }: any) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState({ name: "", guests: 0 });
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      const res = await fetch(`/api/attendees/${deleteTargetId}`, {
        method: "DELETE",
        headers: { "x-access-code": accessCode }
      });
      if (!res.ok) throw new Error("Could not delete");
      setDeleteTargetId(null);
      onRefresh();
    } catch (err) {
      alert("Error eliminando registro");
    }
  };

  const startEdit = (person: Attendee) => {
    setEditingId(person.id);
    setEditData({ name: person.name, guests: person.guests });
  };

  const saveEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/attendees/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-access-code": accessCode },
        body: JSON.stringify(editData)
      });
      if (!res.ok) throw new Error("Could not save");
      setEditingId(null);
      onRefresh();
    } catch (err) {
      alert("Error guardando cambios");
    }
  };

  const totalRegistered = shifts.reduce((acc: number, s: Shift) => acc + s.currentCount, 0);
  const totalLimit = shifts.reduce((acc: number, s: Shift) => acc + s.limit, 0);

  return (
    <div className="h-full flex flex-col space-y-8">
      <header className="flex justify-between items-end">
        <div className="flex flex-col">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#3e00ff] mb-1 opacity-40">{UI_TEXT.ADMIN_LABEL}</div>
          <h2 className="text-3xl font-black text-[#3e00ff] tracking-tight uppercase">{UI_TEXT.ADMIN_TITLE}</h2>
        </div>
        <div className="flex gap-4 items-center">
          <div className="bg-white px-6 py-3 border-2 border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">{UI_TEXT.STAT_ACTIVE}</span>
            <div className="text-2xl font-black text-[#3e00ff]">{attendees.length}</div>
          </div>
          <div className="bg-white px-6 py-3 border-2 border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">{UI_TEXT.TOTAL_CAPACITY}</span>
            <div className="text-2xl font-black text-[#3e00ff]">{totalRegistered}/{totalLimit}</div>
          </div>
        </div>
      </header>

      <div className="space-y-12">
        {shifts.map((shift: Shift) => {
          const shiftAttendees = attendees.filter((a: Attendee) => a.shiftId === shift.id);
          const isFull = shift.currentCount >= shift.limit;

          return (
            <div key={shift.id} className="bg-white border-2 border-slate-200 flex flex-col shadow-sm overflow-hidden">
              {/* Shift Banner */}
              <div className="bg-[#3e00ff] text-white px-6 py-4 flex justify-between items-center">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest opacity-80 mb-1">Turno</div>
                  <div className="text-xl font-black uppercase">{shift.name}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-widest opacity-80 mb-1">Disponibilidad</div>
                  <div className={`text-xl font-black ${isFull ? "text-[#ff0000]" : "text-white"}`}>
                    {shift.limit - shift.currentCount} / {shift.limit}
                  </div>
                </div>
              </div>

              {/* Attendees List */}
              <div className="divide-y divide-slate-100">
                {shiftAttendees.length === 0 ? (
                  <div className="px-6 py-8 text-center text-slate-300 font-medium italic">{UI_TEXT.EMPTY_ROSTER}</div>
                ) : (
                  shiftAttendees.map((person: Attendee) => (
                    <div key={person.id} className="flex px-6 py-4 items-center group hover:bg-slate-50 transition-colors">
                      <div className="w-1/2">
                        {editingId === person.id ? (
                          <input 
                            className="w-full px-2 py-1 border-2 border-[#3e00ff] font-bold text-[#3e00ff] outline-none"
                            value={editData.name}
                            onChange={e => setEditData({...editData, name: e.target.value})}
                          />
                        ) : (
                          <div className="font-bold text-[#3e00ff] truncate pr-4">{person.name}</div>
                        )}
                      </div>
                      
                      <div className="w-1/4 flex gap-2 items-center justify-center">
                        <span className="text-[10px] font-bold text-slate-300 uppercase">Plus</span>
                        {editingId === person.id ? (
                          <select 
                            className="px-2 py-1 border-2 border-[#3e00ff] text-xs font-bold"
                            value={editData.guests}
                            onChange={e => setEditData({...editData, guests: parseInt(e.target.value)})}
                          >
                            {UI_TEXT.GUEST_OPTIONS.map(n => <option key={n} value={n - 1}>{n}</option>)}
                          </select>
                        ) : (
                          <div className="font-bold text-slate-400">Total: {person.guests + 1}</div>
                        )}
                      </div>

                      <div className="w-1/4 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {editingId === person.id ? (
                          <div className="flex gap-2">
                            <button onClick={() => saveEdit(person.id)} className="text-[#3e00ff] hover:underline text-[10px] font-bold uppercase py-2 px-3 bg-blue-50">Guardar</button>
                            <button onClick={() => setEditingId(null)} className="text-slate-400 hover:underline text-[10px] font-bold uppercase py-2 px-3">Cancelar</button>
                          </div>
                        ) : (
                          <>
                            <button onClick={() => startEdit(person)} className="text-[#3e00ff] hover:text-indigo-800 p-2 rounded-full hover:bg-blue-50 transition-colors">
                              <RefreshCw className="w-5 h-5" />
                            </button>
                            <button onClick={() => setDeleteTargetId(person.id)} className="text-[#ff0000] hover:text-red-700 p-2 rounded-full hover:bg-red-50 transition-colors">
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {deleteTargetId && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white border-4 border-[#ff0000] p-8 max-w-md w-full shadow-2xl text-center"
            >
              <Trash2 className="w-12 h-12 text-[#ff0000] mx-auto mb-4" />
              <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 mb-2">Confirmar Eliminación</h3>
              <p className="text-slate-500 font-medium mb-8">
                {UI_TEXT.DELETE_CONFIRM}
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeleteTargetId(null)}
                  className="flex-1 py-4 border-2 border-slate-100 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:border-slate-300 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 py-4 bg-[#ff0000] text-white font-bold uppercase tracking-widest text-[10px] hover:bg-red-700 transition-colors shadow-lg shadow-red-500/20"
                >
                  Eliminar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
