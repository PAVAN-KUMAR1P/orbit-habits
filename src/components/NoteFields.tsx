interface NoteFieldsProps {
  book: string;
  pages: string;
  onBook: (book: string) => void;
  onPages: (pages: string) => void;
}

export function NoteFields({ book, pages, onBook, onPages }: NoteFieldsProps) {
  return (
    <div className="grid grid-cols-[1fr_7rem] gap-3">
      <label className="grid gap-1.5 text-muted">
        Book (optional)
        <input className="field" value={book} maxLength={120} onChange={(e) => onBook(e.target.value)} />
      </label>
      <label className="grid gap-1.5 text-muted">
        Pages read
        <input
          className="field"
          value={pages}
          inputMode="numeric"
          maxLength={4}
          onChange={(e) => onPages(e.target.value.replace(/\D/g, ''))}
        />
      </label>
    </div>
  );
}
