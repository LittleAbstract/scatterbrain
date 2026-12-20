import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { countContents, createContainer, createItem, deleteContainer, updateContainer } from '../lib/store';
import { back, href } from '../router';
import { AddMany } from '../components/AddMany';
import { Breadcrumbs, ContainerRow, Icon, PhotoField, Thumb, TopBar, toast, useObjectUrl } from '../components/ui';

export function ContainerScreen({ id }: { id: string }) {
  const data = useLiveQuery(async () => {
    const c = await db.containers.get(id);
    if (!c) return { c: null } as const;
    const [subs, items] = await Promise.all([
      db.containers.where('parentId').equals(id).toArray(),
      db.items.where('containerId').equals(id).toArray(),
    ]);
    const subIds = subs.map((s) => s.id);
    const [subSubs, subItems] = await Promise.all([
      db.containers.where('parentId').anyOf(subIds).toArray(),
      db.items.where('containerId').anyOf(subIds).toArray(),
    ]);
    const counts = new Map<string, number>();
    for (const x of subSubs) counts.set(x.parentId!, (counts.get(x.parentId!) ?? 0) + 1);
    for (const x of subItems) counts.set(x.containerId, (counts.get(x.containerId) ?? 0) + 1);
    const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
    return { c, subs: subs.sort(byName), items: items.sort(byName), counts };
  }, [id]);

  const [editing, setEditing] = useState(false);
  const [addKind, setAddKind] = useState<'item' | 'container'>('item');
  const [newName, setNewName] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const photoUrl = useObjectUrl(data?.c?.photo);

  if (!data) return null;
  if (!data.c) {
    return (
      <>
        <TopBar title="Not found" />
        <div className="empty"><strong>This bag or box doesn't exist</strong>It may have been deleted, or this label is from another device.</div>
        <a className="btn block" href={href.home()}>Go home</a>
      </>
    );
  }
  const { c, subs, items, counts } = data;

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    if (addKind === 'item') {
      await createItem(name, id);
      toast(`Added ${name}`);
    } else {
      await createContainer(name, id);
      toast(`Added ${name} inside ${c.name}`);
    }
    setNewName('');
    input.current?.focus(); // stay ready for the next thing
  };

  const remove = async () => {
    const n = await countContents(id);
    const what = [n.containers && `${n.containers} bag/box${n.containers > 1 ? 'es' : ''}`, n.items && `${n.items} item${n.items > 1 ? 's' : ''}`]
      .filter(Boolean).join(' and ');
    const msg = what
      ? `Delete "${c.name}" and everything inside it (${what})? This can't be undone.`
      : `Delete "${c.name}"?`;
    if (!confirm(msg)) return;
    await deleteContainer(id, { cascade: true });
    toast(`Deleted ${c.name}`);
    back(c.parentId ? href.container(c.parentId) : href.home());
  };

  return (
    <>
      <TopBar
        title={c.name}
        backTo={c.parentId ? href.container(c.parentId) : href.home()}
        right={
          <button className="icon-btn" aria-label={editing ? 'Done editing' : 'Edit'} onClick={() => setEditing(!editing)}>
            {editing ? <strong style={{ color: 'var(--accent)', fontSize: 15 }}>Done</strong> : Icon.edit()}
          </button>
        }
      />
      <Breadcrumbs containerId={c.id} />

      {editing ? (
        <>
          <PhotoField small photo={c.photo} onChange={(photo) => updateContainer(id, { photo })} />
          <label className="field"><span>Name</span>
            <input defaultValue={c.name} onBlur={(e) => e.target.value.trim() && updateContainer(id, { name: e.target.value.trim() })} />
          </label>
          <label className="field"><span>Notes (searchable)</span>
            <textarea defaultValue={c.notes ?? ''} placeholder="e.g. lives on the top shelf" onBlur={(e) => updateContainer(id, { notes: e.target.value })} />
          </label>
          <div className="actions">
            <a className="btn secondary" href={href.move('container', id)}>{Icon.move()} Move</a>
            <a className="btn secondary" href={href.labels([id])}>{Icon.qr()} QR label</a>
            <button className="btn danger" onClick={remove}>{Icon.trash()} Delete</button>
          </div>
        </>
      ) : (
        <>
          {photoUrl && <div className="photo-box photo-small" onClick={() => setEditing(true)}><img src={photoUrl} alt="" /></div>}
          {c.notes && <div className="notes">{c.notes}</div>}
        </>
      )}

      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <button
          type="button" className="btn secondary" style={{ padding: '0 12px' }}
          onClick={() => { setAddKind(addKind === 'item' ? 'container' : 'item'); input.current?.focus(); }}
          aria-label={`Adding ${addKind === 'item' ? 'an item' : 'a bag or box'}; tap to switch`}
        >
          {addKind === 'item' ? Icon.tag() : Icon.box()}
        </button>
        <input
          ref={input} value={newName} onChange={(e) => setNewName(e.target.value)} enterKeyHint="done"
          placeholder={addKind === 'item' ? `Add item to ${c.name}` : `Add pocket / box inside ${c.name}`}
          aria-label="Name to add"
        />
        <button className="btn" type="submit" disabled={!newName.trim()} aria-label="Add">{Icon.plus()}</button>
      </form>

      <AddMany container={c} />

      {subs.length > 0 && (
        <>
          <div className="section-title">Inside · bags &amp; boxes</div>
          <div className="list">
            {subs.map((s) => <ContainerRow key={s.id} c={s} count={counts.get(s.id) ?? 0} />)}
          </div>
        </>
      )}

      <div className="section-title">Items{items.length ? ` · ${items.length}` : ''}</div>
      {items.length ? (
        <div className="list">
          {items.map((i) => (
            <div key={i.id} className="row split">
              <a className="row-link" href={href.item(i.id)}>
                <Thumb photo={i.photo} kind="item" />
                <span className="main">
                  <span className="title">{i.name}{i.qty && i.qty > 1 ? ` ×${i.qty}` : ''}</span>
                  {i.notes && <span className="sub">{i.notes}</span>}
                </span>
              </a>
              <a className="icon-btn" href={href.move('item', i.id)} aria-label={`Move ${i.name}`}>{Icon.move()}</a>
            </div>
          ))}
        </div>
      ) : (
        <div className="list"><div className="empty">Nothing listed yet. Type above to add what's in here.</div></div>
      )}

      {!editing && (
        <div className="actions">
          <a className="btn secondary" href={href.move('container', id)}>{Icon.move()} Move</a>
          <a className="btn secondary" href={href.labels([id])}>{Icon.qr()} QR label</a>
        </div>
      )}
    </>
  );
}
