import React from 'react';
import './Slider.css';

export interface SliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  id?: string;
  className?: string;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  formatValue,
  id,
  className = '',
}) => {
  return (
    <div className={`ui-slider-wrapper ${className}`.trim()}>
      <div className="ui-slider-header">
        {label && (
          <label htmlFor={id} className="ui-label">
            {label}
          </label>
        )}
        <span className="ui-slider-value">
          {formatValue ? formatValue(value) : value}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className={`ui-slider ${className.includes('nodrag') ? 'nodrag' : ''}`.trim()}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
};

export default Slider;
