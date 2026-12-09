import StatusMessage from './StatusMessage.jsx';
import React,{useEffect,useId,useState,useRef} from 'react';

const units = [
  ['pcs', 'Pieces (pcs)'],
  ['kg', 'Kilograms (kg)'],
  ['g', 'Grams (g)'],
  ['L', 'Liters (L)'],
  ['mL', 'Milliliters (mL)'],
  ['pack', 'Packs'],
  ['box', 'Boxes'],
  ['bag', 'Bags'],
  ['bottle', 'Bottles'],
  ['tray', 'Trays'],
  ['dozen', 'Dozens'],
];

function UnitSelect({ value, onChange, savedUnit }) {
  const labelId = useId();
  const hasSavedUnit = savedUnit && !units.some(([unit]) => unit === savedUnit);
  return <label><span id={labelId}>Unit</span>
    <select required aria-labelledby={labelId} value={value} onChange={event => onChange(event.target.value)}>
      {units.map(([unit, label]) => <option key={unit} value={unit}>{label}</option>)}
      {hasSavedUnit && <option value={savedUnit}>{savedUnit}</option>}
    </select>
  </label>;
}

export default function Inventory({request,active=true}){
 const [items,setItems]=useState([]),[name,setName]=useState(''),[unit,setUnit]=useState('pcs'),[level,setLevel]=useState(5),[qty,setQty]=useState({}),[reason,setReason]=useState({}),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[history,setHistory]=useState({}),[edit,setEdit]=useState(null);
 async function load(force=false){try{setItems((await request('/api/inventory',force?{refresh:true}:{})).items);setError('');}catch(e){setError(e.message);}}
 useEffect(()=>{load();},[]);
 function checkItem(entry) {
   const normalize = text => text.trim().replace(/\s+/g, ' ').toLowerCase();
   const normalizeName = text => text.replace(/\s+/g, '').toLowerCase();
   if (!normalizeName(entry.name) || !normalize(entry.unit)) return 'Enter an item name and unit.';
   if (items.some(item => item._id !== entry._id && normalizeName(item.name) === normalizeName(entry.name) && normalize(item.unit) === normalize(entry.unit))) {
     const original = entry._id && items.find(item => item._id === entry._id);
     if (!original || normalizeName(original.name) !== normalizeName(entry.name) || normalize(original.unit) !== normalize(entry.unit))
       return 'An inventory item with this name and unit already exists.';
   }
   return '';
 }
 async function add(e){e.preventDefault();const problem=checkItem({name,unit});if(problem)return setError(problem);setBusy(true);try{await request('/api/inventory',{method:'POST',body:JSON.stringify({name,unit,reorderLevel:Number(level)})});setName('');setNotice('Item added.');await load();}catch(e){setError(e.message);}finally{setBusy(false);}}
 const pendingMoves = useRef(new Map());
 const moving = useRef(false);
 async function move(item, sign) {
   if (moving.current) return;
   const quantity = Number(qty[item._id]);
   if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 100000000) return setError('Enter a whole quantity between 1 and 100,000,000.');
   const body = JSON.stringify({ delta: sign * quantity, reason: reason[item._id]?.trim() || 'Stock adjustment' });
   const signature = JSON.stringify([item._id, body]);
   const key = pendingMoves.current.get(signature) || crypto.randomUUID();
   pendingMoves.current.set(signature, key);
   moving.current = true;
   setBusy(true);
   setError('');
   try {
     await request(`/api/inventory/${item._id}/movements`, { method: 'POST',
       headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body });
     pendingMoves.current.delete(signature);
     setNotice('Stock transaction recorded.');
     setQty(previous => ({ ...previous, [item._id]: '' }));
     await load();
   } catch (error) { setError(error.message); }
   finally { moving.current = false; setBusy(false); }
 }
 async function viewHistory(item){try{const r=await request(`/api/inventory/${item._id}/movements`);setHistory(p=>({...p,[item._id]:r.movements}));}catch(e){setError(e.message);}}
 async function saveEdit(e){e.preventDefault();const problem=checkItem(edit);if(problem)return setError(problem);setBusy(true);try{await request(`/api/inventory/${edit._id}`,{method:'PATCH',body:JSON.stringify({name:edit.name,unit:edit.unit,reorderLevel:Number(edit.reorderLevel)})});setEdit(null);setNotice('Item updated.');await load();}catch(e){setError(e.message);}finally{setBusy(false);}}
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) load(true);
    wasActive.current = active;
  }, [active]);
 return <div className="phase3"><section className="staff-panel"><h3>Add inventory item</h3><form className="phase3-form" onSubmit={add}><label>Name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><UnitSelect value={unit} onChange={setUnit}/><label>Low-stock threshold<input type="number" required min="0" step="1" value={level} onChange={e=>setLevel(e.target.value)}/></label><button className="primary" disabled={busy}>Add item</button></form></section>{edit&&<section className="staff-panel"><h3>Edit inventory item</h3><form className="phase3-form" onSubmit={saveEdit}><label>Name<input required value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label><UnitSelect value={edit.unit} savedUnit={items.find(item=>item._id===edit._id)?.unit} onChange={unit=>setEdit({...edit,unit})}/><label>Low stock<input type="number" min="0" step="1" required value={edit.reorderLevel} onChange={e=>setEdit({...edit,reorderLevel:e.target.value})}/></label><button disabled={busy}>Save changes</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button></form></section>}{error&&<StatusMessage role="alert">{error}</StatusMessage>}{notice&&<StatusMessage>{notice}</StatusMessage>}<section className="staff-panel"><h3>Inventory levels</h3><div className="phase3-grid">{items.map(item=><article className="phase3-item" key={item._id}><strong>{item.name}</strong><p>{item.quantity} {item.unit} {item.quantity<=item.reorderLevel?'· Low stock':''}</p><label>Quantity<input aria-label={`Quantity for ${item.name}`} type="number" min="1" step="1" value={qty[item._id]??''} onChange={e=>setQty({...qty,[item._id]:e.target.value})}/></label><label>Reason<input aria-label={`Reason for ${item.name}`} maxLength="200" placeholder="Received / used" value={reason[item._id]??''} onChange={e=>setReason({...reason,[item._id]:e.target.value})}/></label><div className="phase3-actions"><button disabled={busy} onClick={()=>move(item,1)}>Stock in</button><button disabled={busy} onClick={()=>move(item,-1)}>Stock out</button></div><div className="phase3-actions"><button type="button" disabled={busy} onClick={()=>setEdit({...item})}>Edit item</button><button type="button" onClick={()=>viewHistory(item)}>Movement history</button></div>{history[item._id]&&<div><h4>Recent movements</h4>{history[item._id].length===0?<p>No transactions yet.</p>:history[item._id].map(m=><p key={m._id}>{new Date(m.createdAt).toLocaleString()}: {m.delta>0?'+':''}{m.delta} ({m.previousQuantity} → {m.newQuantity}) — {m.reason}</p>)}</div>}</article>)}</div>{items.length===0&&<p>No inventory items yet.</p>}</section></div>;
}
