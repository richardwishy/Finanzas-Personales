import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatDateDMY, parseDMYToISO } from '../utils/format';

interface DateInputDMYProps {
  id?: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}

function autoFormatDMYMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function formatDMYInput(raw: string, prev: string): string {
  if (raw.length < prev.length) {
    return raw.replace(/[^0-9/]/g, '').slice(0, 10);
  }
  const cleaned = raw.replace(/[^0-9/]/g, '');
  if (cleaned.endsWith('/')) {
    const slashCount = (cleaned.match(/\//g) || []).length;
    if (slashCount <= 2) return cleaned.slice(0, 10);
  }
  const parts = cleaned.split('/');
  if (parts.length > 1) {
    if (parts.length === 2 && parts[1].length > 2) {
      return `${parts[0].slice(0, 2)}/${parts[1].slice(0, 2)}/${parts[1].slice(2, 6)}`;
    }
    return cleaned.slice(0, 10);
  }
  return autoFormatDMYMask(cleaned);
}

export function DateInputDMY({
  id,
  value,
  onChange,
  required = false,
  placeholder = 'dd/mm/aaaa',
  className = '',
}: DateInputDMYProps) {
  const [text, setText] = useState<string>(() => (value ? formatDateDMY(value) : ''));

  useEffect(() => {
    setText(value ? formatDateDMY(value) : '');
  }, [value]);

  const handleTextChange = (raw: string) => {
    if (!raw.trim()) {
      setText('');
      if (!required) {
        onChange('');
      }
      return;
    }

    const formatted = formatDMYInput(raw, text);
    setText(formatted);

    const iso = parseDMYToISO(formatted);
    if (iso) {
      onChange(iso);
    }
  };

  const handleBlur = () => {
    if (!text.trim()) {
      if (required && value) {
        setText(formatDateDMY(value));
      } else if (!required) {
        onChange('');
      }
      return;
    }

    const iso = parseDMYToISO(text);
    if (iso) {
      setText(formatDateDMY(iso));
      if (iso !== value) onChange(iso);
    } else {
      // Revert to last valid value if invalid/incomplete
      setText(value ? formatDateDMY(value) : '');
    }
  };

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        required={required}
        maxLength={10}
        placeholder={placeholder}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={`${className} pr-10 font-mono tabular-nums`}
      />
      <div
        title="Elegir en calendario"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors overflow-hidden"
      >
        <Calendar className="w-4 h-4 pointer-events-none" />
        <input
          type="date"
          tabIndex={-1}
          aria-label="Abrir calendario"
          value={value}
          onChange={(e) => {
            const nextIso = e.target.value;
            if (nextIso) {
              onChange(nextIso);
              setText(formatDateDMY(nextIso));
            } else if (!required) {
              onChange('');
              setText('');
            }
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
}
