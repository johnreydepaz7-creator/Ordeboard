import React, { useId } from 'react';

const catalog = [
  { category: 'Cakes', products: [
    { id: 'celebration-cake', name: 'Celebration Cake', price: 850, dedication: true, options: {
      size: ['6-inch', '8-inch', '10-inch'], shape: ['Round', 'Square', 'Heart'],
      flavor: ['Chocolate', 'Vanilla', 'Mocha'], finish: ['Buttercream', 'Chocolate ganache'],
    } },
    { id: 'ube-cake', name: 'Ube Chiffon Cake', price: 720, dedication: true, options: {
      size: ['6-inch', '8-inch'], shape: ['Round', 'Square'],
      flavor: ['Ube', 'Ube Macapuno'], finish: ['Whipped cream', 'Buttercream'],
    } },
  ] },
  { category: 'Cupcakes', products: [
    { id: 'cupcakes', name: 'Frosted Cupcakes', price: 360, options: {
      size: ['Box of 6', 'Box of 12'], flavor: ['Vanilla', 'Chocolate', 'Red Velvet'],
      finish: ['Vanilla buttercream', 'Cream cheese frosting'],
    } },
    { id: 'mini-cupcakes', name: 'Mini Cupcakes', price: 280, options: {
      size: ['Box of 12', 'Box of 24'], flavor: ['Vanilla', 'Chocolate', 'Assorted'],
    } },
  ] },
  { category: 'Pastries', products: [
    { id: 'ensaymada', name: 'Ensaymada', price: 210, options: {
      size: ['Box of 4', 'Box of 6'], flavor: ['Classic cheese', 'Ube cheese'],
    } },
    { id: 'cookies', name: 'Bakery Cookies', price: 180, options: {
      size: ['Box of 6', 'Box of 12'], flavor: ['Chocolate chip', 'Double chocolate', 'Oatmeal raisin'],
    } },
  ] },
];
const optionLabels = { size: 'Size', shape: 'Shape', flavor: 'Flavor', finish: 'Frosting' };
const categories = [...catalog.map(group => group.category), 'Custom'];

export function describeProduct(name, selection) {
  return [
    name,
    selection?.size,
    selection?.shape,
    selection?.flavor,
    selection?.finish,
    selection?.dedication?.trim() && `Dedication: “${selection.dedication.trim()}”`,
  ].filter(Boolean).join(' · ');
}

export default function ProductPicker({ name, selection, onChange, maxNameLength = 120 }) {
  const pickerId = useId();
  const category = selection?.category || (name ? 'Custom' : '');
  const products = catalog.find(group => group.category === category)?.products || [];
  const product = products.find(entry => entry.id === selection?.productId);
  const options = product?.options || {};

  function selectProduct(id) {
    const entry = products.find(option => option.id === id);
    if (!entry) {
      onChange({ name: '', selection: { category }, price: '' });
      return;
    }
    onChange({
      name: entry.name,
      selection: { category, productId: id, name: entry.name },
      price: entry.price,
    });
  }

  return <fieldset className="product-picker">
    <legend>Product category</legend>
    <div className="quick-filters product-categories">
      {categories.map(option => <button key={option} type="button"
        className={option === category ? 'selected' : ''}
        aria-pressed={option === category}
        onClick={() => {
          if (option !== category) onChange({ name: '', selection: { category: option }, price: '' });
        }}>{option}</button>)}
    </div>
    <div className="product-fields">
      {category === 'Custom' ? <label>Product description
        <input required maxLength={maxNameLength} value={name} onChange={event => onChange({ name: event.target.value, selection: { category } })}/>
      </label> : <label><span id={pickerId + '-product'}>Product</span>
        <select required aria-labelledby={pickerId + '-product'} value={selection?.productId || ''} onChange={event => selectProduct(event.target.value)}>
          <option value="">{category ? 'Choose a product' : 'Choose a category first'}</option>
          {selection?.productId && !product && <option value={selection.productId}>{selection.name}</option>}
          {products.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>}
      {Object.entries(optionLabels).map(([key, label]) => {
        const choices = options[key] || [];
        const saved = selection?.[key] || '';
        if (!choices.length && !saved) return null;
        const labelId = pickerId + '-' + key;
        return <label key={key}><span id={labelId}>{label}</span>
          <select required aria-labelledby={labelId} value={saved}
            onChange={event => onChange({ name, selection: { ...selection, [key]: event.target.value } })}>
            <option value="">Choose {label.toLowerCase()}</option>
            {saved && !choices.includes(saved) && <option value={saved}>{saved}</option>}
            {choices.map(choice => <option key={choice}>{choice}</option>)}
          </select>
        </label>;
      })}
      {(product?.dedication || selection?.dedication) && <label className="product-dedication">Dedication (optional)
        <input maxLength={120} value={selection?.dedication || ''}
          onChange={event => onChange({ name, selection: { ...selection, dedication: event.target.value } })}/>
      </label>}
    </div>
  </fieldset>;
}
