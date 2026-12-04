'use client'

import { forwardRef, useEffect, useId, useMemo, useState } from 'react'

export type ComboOption = {
  id: string
  label: string
  keywords?: string
  meta?: string
  aside?: string
}

type Props = {
  label: string
  placeholder?: string
  options: ComboOption[]
  value: string
  onChange: (id: string) => void
  onPicked?: () => void
  onCreate?: (name: string) => void
  creating?: boolean
  autoFocus?: boolean
}

export const ComboBox = forwardRef<HTMLInputElement, Props>(function ComboBox(
  { label, placeholder, options, value, onChange, onPicked, onCreate, creating, autoFocus },
  ref,
) {
  const listId = useId()
  const selected = options.find((option) => option.id === value)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)

  useEffect(() => {
    if (!open) setText(selected?.label ?? '')
  }, [open, selected?.label])

  const filtered = useMemo(() => {
    const query = text.trim().toLowerCase()
    const list = query
      ? options.filter((option) => `${option.label} ${option.keywords ?? ''} ${option.meta ?? ''}`.toLowerCase().includes(query))
      : options
    return list.slice(0, 20)
  }, [options, text])

  const showCreate =
    Boolean(onCreate && text.trim()) &&
    !options.some((option) => option.label.toLowerCase() === text.trim().toLowerCase())

  function choose(id: string) {
    onChange(id)
    setOpen(false)
    onPicked?.()
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setHighlight((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (open && filtered[highlight]) choose(filtered[highlight].id)
      else if (open && showCreate) {
        setOpen(false)
        onCreate?.(text.trim())
      }
    }
  }

  return (
    <div className="relative">
      {label ? <span className="mb-1 block text-xs font-medium text-stone-500">{label}</span> : null}
      <input
        ref={ref}
        className="field"
        value={open ? text : selected?.label ?? text}
        placeholder={placeholder ?? selected?.label ?? 'Search'}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        onFocus={() => {
          setText('')
          setOpen(true)
          setHighlight(0)
        }}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120)
        }}
        onChange={(event) => {
          setText(event.target.value)
          setOpen(true)
          setHighlight(0)
        }}
        onKeyDown={onKeyDown}
      />
      {open ? (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-auto rounded-xl border border-stone-200 bg-white py-1 shadow-card">
          {filtered.map((option, index) => (
            <li key={option.id}>
              <button
                type="button"
                role="option"
                aria-selected={option.id === value}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm ${index === highlight ? 'bg-brass-soft' : 'hover:bg-stone-50'}`}
                onMouseDown={(event) => {
                  event.preventDefault()
                  choose(option.id)
                }}
                onMouseEnter={() => setHighlight(index)}
              >
                {option.meta ? <span className="w-28 shrink-0 truncate font-mono text-xs text-stone-500">{option.meta}</span> : null}
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.aside ? <span className="shrink-0 text-xs text-stone-500">{option.aside}</span> : null}
              </button>
            </li>
          ))}
          {showCreate ? (
            <li>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm font-medium text-navy hover:bg-stone-50"
                onMouseDown={(event) => {
                  event.preventDefault()
                  setOpen(false)
                  onCreate?.(text.trim())
                }}
              >
                {creating ? 'Saving…' : `Add “${text.trim()}”`}
              </button>
            </li>
          ) : null}
          {filtered.length === 0 && !showCreate ? <li className="px-3 py-2 text-sm text-stone-500">No matches</li> : null}
        </ul>
      ) : null}
    </div>
  )
})
