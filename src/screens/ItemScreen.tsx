import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { getPath, formatPath } from '../lib/path';
import { deleteItem, updateItem } from '../lib/store';
import { back, href } from '../router';
import { Breadcrumbs, Icon, PhotoField, TopBar, toast } from '../components/ui';

export function ItemScreen({ id }: { id: string }) {
  const data = useLiveQuery(async () => {
    const item = await db.items.get(id);
    if (!item) return { item: null } as const;
    return { item, path: await getPath(item.containerId) };
  }, [id]);

  if (!data) return null;
  if (!data.item) {
    return (
      <>
        <TopBar title="Not found" />
        <div className="empty"><strong>This item doesn't exist anymore</strong></div>
        <a className="btn block" href={href.home()}>Go home</a>
      </>
    );
  }
  const { item, path } = data;
  const here = path[path.length - 1];

  const remove = async () => {
    if (!confirm(`Delete "${item.name}"?`)) return;
    await deleteItem(id);
    toast(`Deleted ${item.name}`);
    back(href.container(item.containerId));
  };

  return (
    <>
      <TopBar title={item.name} backTo={href.container(item.containerId)} />
      <Breadcrumbs containerId={item.containerId} includeSelf />

      <a className="location" href={href.container(item.containerId)}>
        {Icon.pin()}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="label">It's in</div>
          <div className="where">{here?.name ?? 'Unknown'}</div>
          {path.length > 1 && <div className="label">{formatPath(path.slice(0, -1))}</div>}
        </div>
      </a>

      <div className="actions" style={{ gridTemplateColumns: '1fr' }}>
        <a className="btn block" href={href.move('item', id)}>{Icon.move()} Move somewhere else</a>
      </div>

      <div style={{ marginTop: 16 }}>
        <PhotoField photo={item.photo} onChange={(photo) => updateItem(id, { photo })} />
      </div>

      <label className="field"><span>Name</span>
        <input defaultValue={item.name} onBlur={(e) => e.target.value.trim() && updateItem(id, { name: e.target.value.trim() })} />
      </label>
      <label className="field"><span>How many</span>
        <input
          type="number" inputMode="numeric" min={1} defaultValue={item.qty ?? ''} placeholder="1"
          onBlur={(e) => updateItem(id, { qty: e.target.value ? Math.max(1, Number(e.target.value)) : undefined })}
        />
      </label>
      <label className="field"><span>Notes (searchable)</span>
        <textarea defaultValue={item.notes ?? ''} placeholder="Color, brand, what it's for…" onBlur={(e) => updateItem(id, { notes: e.target.value })} />
      </label>

      <div className="actions">
        <button className="btn danger" onClick={remove}>{Icon.trash()} Delete item</button>
      </div>
    </>
  );
}
