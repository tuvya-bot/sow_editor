import React, { useState, useMemo } from 'react';
import { createEditor } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';
import { withHistory } from 'slate-history';

const SimpleEditor = () => {
  const editor = useMemo(() => withHistory(withReact(createEditor())), []);
  
  const [value, setValue] = useState([
    {
      type: 'paragraph',
      children: [{ text: 'MAP Mobilize SOW Template - Simple Editor Test' }],
    },
    {
      type: 'paragraph',
      children: [{ text: 'This is a test to ensure the basic Slate editor works.' }],
    },
  ]);

  const renderElement = ({ attributes, children, element }) => {
    switch (element.type) {
      case 'heading-one':
        return <h1 {...attributes}>{children}</h1>;
      case 'heading-two':
        return <h2 {...attributes}>{children}</h2>;
      default:
        return <p {...attributes}>{children}</p>;
    }
  };

  const renderLeaf = ({ attributes, children, leaf }) => {
    if (leaf.bold) {
      children = <strong>{children}</strong>;
    }
    return <span {...attributes}>{children}</span>;
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h1>Simple Slate Editor Test</h1>
      <div style={{ border: '1px solid #ccc', padding: '20px', minHeight: '300px' }}>
        <Slate
          editor={editor}
          initialValue={value}
          onChange={setValue}
        >
          <Editable
            renderElement={renderElement}
            renderLeaf={renderLeaf}
            placeholder="Start typing..."
          />
        </Slate>
      </div>
    </div>
  );
};

export default SimpleEditor;