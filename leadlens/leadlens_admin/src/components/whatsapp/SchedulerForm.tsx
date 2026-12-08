import React, { useState, useEffect } from 'react';
import { Calendar, Clock, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { ThemedDatePicker } from '@/components/Common/ThemedDatePicker';

interface SchedulerFormProps {
  scheduledDate: string;
  scheduledTime: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  isActive: boolean;
}

export function SchedulerForm({
  scheduledDate,
  scheduledTime,
  onDateChange,
  onTimeChange,
  isActive,
}: SchedulerFormProps) {
  const [currentISTTimeStr, setCurrentISTTimeStr] = useState('');

  // Helper to obtain a Date object representing the current moment in IST
  const getNowInIST = () => {
    const now = new Date();
    const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
    return new Date(istString);
  };

  const getISTDateString = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const getISTTimeString = (d: Date) => {
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${min}`;
  };

  // Update clock ticker for current IST
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentISTTimeStr(
        now.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!isActive) return null;

  // Preset actions
  const applyPreset = (preset: '15m' | '30m' | '1h' | '2h' | 'tmrw10' | 'tmrw15' | 'tmrw18') => {
    const now = getNowInIST();
    if (preset === '15m') {
      now.setMinutes(now.getMinutes() + 15);
      onDateChange(getISTDateString(now));
      onTimeChange(getISTTimeString(now));
    } else if (preset === '30m') {
      now.setMinutes(now.getMinutes() + 30);
      onDateChange(getISTDateString(now));
      onTimeChange(getISTTimeString(now));
    } else if (preset === '1h') {
      now.setHours(now.getHours() + 1);
      onDateChange(getISTDateString(now));
      onTimeChange(getISTTimeString(now));
    } else if (preset === '2h') {
      now.setHours(now.getHours() + 2);
      onDateChange(getISTDateString(now));
      onTimeChange(getISTTimeString(now));
    } else if (preset === 'tmrw10') {
      now.setDate(now.getDate() + 1);
      onDateChange(getISTDateString(now));
      onTimeChange('10:00');
    } else if (preset === 'tmrw15') {
      now.setDate(now.getDate() + 1);
      onDateChange(getISTDateString(now));
      onTimeChange('15:00');
    } else if (preset === 'tmrw18') {
      now.setDate(now.getDate() + 1);
      onDateChange(getISTDateString(now));
      onTimeChange('18:00');
    }
  };

  // Human readable preview calculation in IST
  const getHumanReadableSchedule = () => {
    if (!scheduledDate || !scheduledTime) return null;

    try {
      const [year, month, day] = scheduledDate.split('-').map(Number);
      const [hours, minutes] = scheduledTime.split(':').map(Number);
      if (!year || !month || !day || isNaN(hours) || isNaN(minutes)) return null;

      const target = new Date(year, month - 1, day, hours, minutes);
      const now = getNowInIST();
      const diffMs = target.getTime() - now.getTime();
      const isPast = diffMs <= 0;

      const formatter = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      });

      let relative = '';
      if (!isPast) {
        const diffMins = Math.round(diffMs / 60000);
        if (diffMins < 60) {
          relative = `in ${diffMins} min${diffMins === 1 ? '' : 's'}`;
        } else {
          const diffHours = Math.floor(diffMins / 60);
          const remMins = diffMins % 60;
          if (diffHours < 24) {
            relative = `in ${diffHours} hr${diffHours === 1 ? '' : 's'}${remMins > 0 ? ` ${remMins}m` : ''}`;
          } else {
            const diffDays = Math.floor(diffHours / 24);
            relative = `in ${diffDays} day${diffDays === 1 ? '' : 's'}`;
          }
        }
      }

      return {
        formatted: `${formatter.format(target)} IST`,
        isPast,
        relative,
      };
    } catch (e) {
      return null;
    }
  };

  const scheduleInfo = getHumanReadableSchedule();
  const minDateIST = getISTDateString(getNowInIST());

  return (
    <div className="bg-[#080E1E] border border-cyan-500/20 rounded-2xl p-5 shadow-2xl space-y-4 animate-fade-in">
      {/* Header bar with IST Time live indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <Calendar className="h-4.5 w-4.5 text-cyan-400" />
          <h4 className="font-bold text-white text-sm">Schedule Broadcast Launch (IST)</h4>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-cyan-950/40 border border-cyan-800/40 rounded-full text-[11px] font-mono text-cyan-300">
          <Clock className="h-3 w-3 text-cyan-400 animate-pulse" />
          <span>Current IST: <strong className="text-white">{currentISTTimeStr || 'Loading...'}</strong></span>
        </div>
      </div>

      {/* Quick Schedule Presets */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <Sparkles className="h-3 w-3 text-cyan-400" />
          Quick Schedule Shortcuts (IST)
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset('15m')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            +15 Mins
          </button>
          <button
            type="button"
            onClick={() => applyPreset('30m')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            +30 Mins
          </button>
          <button
            type="button"
            onClick={() => applyPreset('1h')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            +1 Hour
          </button>
          <button
            type="button"
            onClick={() => applyPreset('2h')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            +2 Hours
          </button>
          <button
            type="button"
            onClick={() => applyPreset('tmrw10')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            Tomorrow 10:00 AM
          </button>
          <button
            type="button"
            onClick={() => applyPreset('tmrw15')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            Tomorrow 03:00 PM
          </button>
          <button
            type="button"
            onClick={() => applyPreset('tmrw18')}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-700/60 text-slate-300 text-xs font-semibold rounded-lg border border-slate-800 transition-all cursor-pointer"
          >
            Tomorrow 06:00 PM
          </button>
        </div>
      </div>

      {/* Date & Time Input Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        {/* Date Field */}
        <div>
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
            Send Date <span className="text-cyan-400 font-semibold">(IST)</span>
          </label>
          <ThemedDatePicker
            value={scheduledDate}
            minDate={minDateIST}
            onChange={(val) => onDateChange(val)}
            placeholder="Select send date..."
            required
          />
        </div>

        {/* Time Field */}
        <div>
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
            Send Time <span className="text-cyan-400 font-semibold">(IST 24h / 12h)</span>
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-cyan-400">
              <Clock className="h-4 w-4" />
            </span>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => onTimeChange(e.target.value)}
              onClick={(e) => {
                try {
                  (e.currentTarget as any).showPicker?.();
                } catch (_) {}
              }}
              style={{ colorScheme: 'dark' }}
              required
              className="w-full pl-10 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-semibold text-white cursor-pointer hover:border-cyan-600/60 focus:outline-hidden focus:border-cyan-400 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Live Confirmation Preview or Warning Banner */}
      {scheduleInfo ? (
        scheduleInfo.isPast ? (
          <div className="p-3 bg-rose-500/10 rounded-xl border border-rose-500/30 flex items-start gap-2.5 animate-shake">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-200">
              <span className="font-bold">Invalid Schedule Time:</span> The selected time is in the past in IST. Please select a time in the future.
            </div>
          </div>
        ) : (
          <div className="p-3.5 bg-linear-to-r from-cyan-950/50 to-blue-950/40 rounded-xl border border-cyan-500/40 flex items-start gap-3 shadow-lg">
            <CheckCircle2 className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="text-cyan-200">
                <span className="font-bold text-white">Scheduled for Automatic Launch:</span>
              </div>
              <div className="text-sm font-extrabold text-white tracking-wide">
                {scheduleInfo.formatted}
              </div>
              {scheduleInfo.relative && (
                <div className="text-[11px] font-semibold text-cyan-400">
                  Broadcast launches {scheduleInfo.relative}
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-500/20 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-300">
            Please select both <strong className="text-white">Send Date</strong> and <strong className="text-white">Send Time</strong> above or click one of the quick shortcuts.
          </div>
        </div>
      )}
    </div>
  );
}
