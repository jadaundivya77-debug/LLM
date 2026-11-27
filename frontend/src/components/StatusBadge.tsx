import React from 'react';
import { CheckCircle2, Clock, AlertCircle, Loader2 } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
}) => {
  const normalized = status.toLowerCase();

  const getStyle = () => {
    switch (normalized) {
      case 'completed':
      case 'success':
        return {
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dot: 'bg-emerald-500',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
          label: 'Completed',
        };
      case 'in_progress':
      case 'cloning':
      case 'discovering':
      case 'analyzing_ast':
      case 'building_callgraph':
        return {
          bg: 'bg-blue-50 text-blue-700 border-blue-200',
          dot: 'bg-blue-500 animate-pulse',
          icon: <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" />,
          label: normalized === 'cloning' ? 'Cloning' : normalized === 'analyzing_ast' ? 'AST Analysis' : normalized === 'building_callgraph' ? 'Building Graph' : 'In Progress',
        };
      case 'failed':
      case 'syntax_error':
      case 'read_error':
        return {
          bg: 'bg-rose-50 text-rose-700 border-rose-200',
          dot: 'bg-rose-500',
          icon: <AlertCircle className="w-3.5 h-3.5 text-rose-600" />,
          label: normalized === 'syntax_error' ? 'Syntax Error' : 'Failed',
        };
      case 'queued':
      case 'pending':
      default:
        return {
          bg: 'bg-slate-100 text-slate-600 border-slate-200',
          dot: 'bg-slate-400',
          icon: <Clock className="w-3.5 h-3.5 text-slate-500" />,
          label: 'Pending',
        };
    }
  };

  const style = getStyle();
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${style.bg} ${sizeClasses} transition-colors`}
    >
      {showIcon && style.icon}
      <span>{style.label}</span>
    </span>
  );
};
