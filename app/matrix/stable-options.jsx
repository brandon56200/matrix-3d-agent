// All alternatives share one grid cell so wrapping at the current width
// reserves exactly the space the longest option needs.
export default function StableOptions({items, selected, children, inline=false}) {
  const Tag = inline ? 'span' : 'div';
  return <Tag className="mxStableOptions">{items.map((item, index) =>
    <Tag key={index} aria-hidden={index !== selected || undefined}>
      {children(item, index)}
    </Tag>
  )}</Tag>;
}
