import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './statusMessages.css';

export default function StatusMessage({ children, role = 'status' }) {
  const anchor = useRef(null);
  const [target, setTarget] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const message = React.Children.toArray(children).filter(value => typeof value === 'string').join('');
  useLayoutEffect(() => { setDismissed(false); }, [message, role]);
  useEffect(() => {
    if (!target || dismissed) return;
    const timer = window.setTimeout(() => setDismissed(true), 5000);
    return () => window.clearTimeout(timer);
  }, [target, dismissed, message, role]);
  useLayoutEffect(() => {
    const source = anchor.current;
    const owner = source.closest('dialog') || document.body;
    let stack = owner.querySelector(':scope > .status-message-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'status-message-stack';
      owner.appendChild(stack);
    }
    stack.dataset.sources = String(Number(stack.dataset.sources || 0) + 1);
    const sync = () => setTarget(source.parentElement.closest('[hidden]') ? null : stack);
    sync();
    const observer = new MutationObserver(sync);
    for (let node = source.parentElement; node; node = node.parentElement) {
      observer.observe(node, { attributes: true, attributeFilter: ['hidden'] });
    }
    return () => {
      observer.disconnect();
      stack.dataset.sources = String(Number(stack.dataset.sources) - 1);
      if (stack.dataset.sources === '0') stack.remove();
    };
  }, []);
  return <><span ref={anchor} hidden />{target && !dismissed && createPortal(
    <div className="status-message-box" data-kind={role}>
      <div role={role}>{children}</div>
      <button type="button" aria-label="Dismiss message" onClick={() => setDismissed(true)}>×</button>
    </div>, target)}</>;
}
