// Keep the glyph interior solid and mask only its outer edge.
// A diagonal tile breaks horizontal and vertical strokes alike.
export function OutlineFilters({ id }: { id: string }) {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute pointer-events-none">
      <defs>
        {["dashed", "dotted"].map(pattern => {
          const size = pattern === "dashed" ? 7 : 4;
          const width = pattern === "dashed" ? 3 : 1.2;
          const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><path d="M0 0L${size} ${size} M-1 ${size-1}l2 2 M${size-1} -1l2 2" stroke="white" stroke-width="${width}"/></svg>`;
          return (
            <filter key={pattern} id={id + pattern} colorInterpolationFilters="sRGB">
              <feImage href={"data:image/svg+xml," + encodeURIComponent(tile)}
                x="0" y="0" width={size} height={size} result="tile" />
              <feTile in="tile" result="pattern" />
              <feMorphology in="SourceAlpha" operator="erode" radius="1" result="interior" />
              <feComposite in="interior" in2="pattern" operator="over" result="mask" />
              <feComposite in="SourceGraphic" in2="mask" operator="in" />
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}
