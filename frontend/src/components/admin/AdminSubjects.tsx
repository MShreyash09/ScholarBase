import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEPARTMENTS, type SubjectDto } from "@scholarbase/shared-types";
import { subjectsApi } from "@/lib/api/academic";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const selectClass = "h-10 rounded-lg border border-control bg-surface px-3 text-sm text-foreground";

/** List a department's subjects for one semester; edit, delete or merge duplicates. */
export function AdminSubjects() {
  const [department, setDepartment] = useState(DEPARTMENTS[0].code);
  const [semester, setSemester] = useState(1);

  const { data: subjects, isLoading } = useQuery({
    queryKey: ["subjects", { department, semester }],
    queryFn: () => subjectsApi.list({ department, semester }),
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <select className={selectClass} value={department} onChange={(e) => setDepartment(e.target.value)}>
          {DEPARTMENTS.map((d) => (
            <option key={d.code} value={d.code}>
              {d.label}
            </option>
          ))}
        </select>
        <select className={selectClass} value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <p className="text-sm text-foreground-muted">Loading…</p>}
      {subjects?.length === 0 && <p className="text-sm text-foreground-muted">No subjects here.</p>}
      <ul className="flex flex-col divide-y divide-control">
        {subjects?.map((s) => (
          <SubjectRow key={s.id} subject={s} siblings={subjects} />
        ))}
      </ul>
    </div>
  );
}

function SubjectRow({ subject, siblings }: { subject: SubjectDto; siblings: SubjectDto[] }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(subject.code);
  const [name, setName] = useState(subject.name);
  const [semester, setSemester] = useState(String(subject.semester ?? ""));
  const [mergeTarget, setMergeTarget] = useState("");

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["subjects"] });
    queryClient.invalidateQueries({ queryKey: ["papers"] });
    queryClient.invalidateQueries({ queryKey: ["notes"] });
  };

  const update = useMutation({
    mutationFn: () =>
      subjectsApi.update(subject.id, {
        code: code.trim(),
        name: name.trim(),
        semester: semester ? Number(semester) : null,
      }),
    onSuccess: () => {
      setEditing(false);
      refresh();
    },
  });
  const remove = useMutation({ mutationFn: () => subjectsApi.remove(subject.id), onSuccess: refresh });
  const merge = useMutation({
    mutationFn: () => subjectsApi.merge(subject.id, mergeTarget),
    onSuccess: refresh,
  });

  const error = update.error ?? remove.error ?? merge.error;
  const busy = update.isPending || remove.isPending || merge.isPending;
  const others = siblings.filter((s) => s.id !== subject.id);

  return (
    <li className="flex flex-col gap-2 py-3">
      {editing ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate();
          }}
        >
          <Input className="w-36" value={code} onChange={(e) => setCode(e.target.value)} required />
          <Input className="min-w-[16rem] flex-1" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input className="w-20" type="number" min={1} max={8} value={semester} onChange={(e) => setSemester(e.target.value)} />
          <Button type="submit" size="sm" disabled={busy}>
            Save
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[16rem] flex-1">
            <p className="font-semibold">{subject.name}</p>
            <p className="text-xs text-foreground-muted">{subject.code}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Edit
          </Button>
          {others.length > 0 && (
            <>
              <select className={selectClass} value={mergeTarget} onChange={(e) => setMergeTarget(e.target.value)}>
                <option value="">Merge into…</option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} — {o.name}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="secondary"
                disabled={!mergeTarget || busy}
                onClick={() => {
                  if (confirm(`Move all papers and notes from ${subject.code} into the selected subject, then delete ${subject.code}?`))
                    merge.mutate();
                }}
              >
                Merge
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => {
              if (confirm(`Delete ${subject.code} — ${subject.name}? All its papers and notes are deleted too.`))
                remove.mutate();
            }}
          >
            Delete
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-danger">{(error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "Something went wrong."}</p>}
    </li>
  );
}
