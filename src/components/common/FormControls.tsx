import React, { useId } from 'react';

interface BaseFieldProps {
  label: string;
  helper?: string;
  error?: string;
  required?: boolean;
  containerClassName?: string;
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {}

export const Input: React.FC<InputProps> = ({
  label,
  helper,
  error,
  required,
  id,
  containerClassName = '',
  className = '',
  ...rest
}) => {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={containerClassName}>
      <label
        htmlFor={fieldId}
        className="block text-[13px] font-medium text-[#111827] mb-1.5"
      >
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>
      <input
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${fieldId}-error` : helper ? `${fieldId}-helper` : undefined
        }
        className={`w-full min-h-[44px] px-3.5 py-2.5 evora-input ${
          error ? 'border-[#DC2626] focus:border-[#DC2626]' : ''
        } ${className}`}
        {...rest}
      />
      {error && (
        <p id={`${fieldId}-error`} className="text-[12px] text-[#DC2626] mt-1 font-medium">
          {error}
        </p>
      )}
      {!error && helper && (
        <p id={`${fieldId}-helper`} className="text-[12px] text-[#6B7280] mt-1">
          {helper}
        </p>
      )}
    </div>
  );
};

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {}

export const Select: React.FC<SelectProps> = ({
  label,
  helper,
  error,
  required,
  id,
  containerClassName = '',
  className = '',
  children,
  ...rest
}) => {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={containerClassName}>
      <label
        htmlFor={fieldId}
        className="block text-[13px] font-medium text-[#111827] mb-1.5"
      >
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>
      <select
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${fieldId}-error` : helper ? `${fieldId}-helper` : undefined
        }
        className={`w-full min-h-[44px] px-3.5 py-2.5 evora-input cursor-pointer ${
          error ? 'border-[#DC2626]' : ''
        } ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && (
        <p id={`${fieldId}-error`} className="text-[12px] text-[#DC2626] mt-1 font-medium">
          {error}
        </p>
      )}
      {!error && helper && (
        <p id={`${fieldId}-helper`} className="text-[12px] text-[#6B7280] mt-1">
          {helper}
        </p>
      )}
    </div>
  );
};

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

export const Textarea: React.FC<TextareaProps> = ({
  label,
  helper,
  error,
  required,
  id,
  containerClassName = '',
  className = '',
  rows = 3,
  ...rest
}) => {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={containerClassName}>
      <label
        htmlFor={fieldId}
        className="block text-[13px] font-medium text-[#111827] mb-1.5"
      >
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>
      <textarea
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${fieldId}-error` : helper ? `${fieldId}-helper` : undefined
        }
        className={`w-full px-3.5 py-2.5 evora-input ${
          error ? 'border-[#DC2626]' : ''
        } ${className}`}
        {...rest}
      />
      {error && (
        <p id={`${fieldId}-error`} className="text-[12px] text-[#DC2626] mt-1 font-medium">
          {error}
        </p>
      )}
      {!error && helper && (
        <p id={`${fieldId}-helper`} className="text-[12px] text-[#6B7280] mt-1">
          {helper}
        </p>
      )}
    </div>
  );
};

export interface DatePickerProps extends Omit<InputProps, 'type'> {}

export const DatePicker: React.FC<DatePickerProps> = (props) => (
  <Input type="date" {...props} />
);
