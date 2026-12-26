import * as THREE from 'three';

// Local X spans the array. Y is its chord and Z is its depth.
export function createFlypastArrayGeometry(variant) {
  if (variant !== 'collector' && variant !== 'arc') {
    throw new RangeError('Unknown flypast array variant');
  }
  const positions = [], colors = [], indices = [];
  const color = hex => new THREE.Color(hex);
  const navy = color('#182a40'), blue = color('#254d70');
  const blueLight = color('#396985'), dark = color('#25333d');
  const gold = color('#c6a66b'), pale = color('#eee9df');
  const pearl = color('#fff4df'), cyan = color('#51d8dd');
  function vertex(p, c) {
    const n = positions.length / 3;
    positions.push(...p);
    colors.push(c.r, c.g, c.b);
    return n;
  }
  function quad(a, b, c, d) { indices.push(a,b,d,b,c,d); }
  // Each face has independent vertices to keep machined edges crisp.
  function face(points, c) {
    const v = points.map(p => vertex(p,c));
    quad(...v);
  }
  function tube(path, ry, rz, c, sides = 6) {
    const rings = path.map(([x,y,z]) => Array.from({length:sides}, (_,j) => {
      const a = 2*Math.PI*j/sides;
      return [x, y+ry*Math.cos(a), z+rz*Math.sin(a)];
    }));
    for (let i=0; i<rings.length-1; i++) for (let j=0; j<sides; j++) {
      const k=(j+1)%sides;
      face([rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j]],c);
    }
    for (const [ring, reverse] of [[rings[0],true],[rings.at(-1),false]]) {
      for (let j=1; j<sides-1; j++) {
        const a=vertex(ring[0],c), b=vertex(ring[j],c), d=vertex(ring[j+1],c);
        indices.push(...(reverse ? [a,d,b] : [a,b,d]));
      }
    }
  }
  if (variant === 'collector') {
    const bend = x => .035*(1-x*x);
    const spine = Array.from({length:17}, (_,i) => {
      const x=-1+i/8;
      return [x,0,bend(x)-.022];
    });
    tube(spine,.013,.018,dark);
    tube(spine.map(([x,y,z])=>[x,y,z+.018]),.0035,.004,gold);
    for (let i=0; i<16; i++) {
      const x0=-.992+i*.124, x1=x0+.115;
      for (const s of [-1,1]) {
        // Cambered photovoltaic vanes with a graphite back and gold rim.
        const point = (x,v,back=false) => [
          x, s*(.016+.151*v),
          bend(x)+.013*Math.sin(Math.PI*v)-.018*v*v-(back?.008:0)
        ];
        for (let j=0;j<3;j++) {
          const v0=j/3, v1=(j+1)/3;
          const top=[point(x0,v0),point(x1,v0),point(x1,v1),point(x0,v1)];
          const bottom=[point(x0,v0,true),point(x0,v1,true),point(x1,v1,true),point(x1,v0,true)];
          face(s>0?top:top.slice().reverse(), j===1?blueLight:blue);
          face(s>0?bottom:bottom.slice().reverse(),navy);
          for (const x of [x0,x1]) {
            const wall=[point(x,v0),point(x,v1),point(x,v1,true),point(x,v0,true)];
            face((x===x0)===(s>0)?wall:wall.reverse(),gold);
          }
        }
        for (const v of [0,1]) {
          const wall=[point(x0,v),point(x1,v),point(x1,v,true),point(x0,v,true)];
          face((v===1)===(s>0)?wall:wall.reverse(),dark);
        }
        // Fine conductor across the cells, visible from either side.
        const v=.66;
        const lift = (x,v,back) => {
          const p=point(x,v,back); p[2]+=back?-.001:.001; return p;
        };
        for (const back of [false,true]) {
          face([lift(x0,v,back),lift(x1,v,back),lift(x1,v+.018,back),lift(x0,v+.018,back)],gold);
        }
        const xm=(x0+x1)/2, z=bend(xm);
        face([[xm-.003,s*.022,z+.002],[xm+.003,s*.022,z+.002],
          [xm+.003,s*.061,z+.015],[xm-.003,s*.061,z+.015]],gold);
        if (i%4===1) {
          const y=s*.023;
          face([[xm-.011,y,z+.006],[xm+.011,y,z+.006],
            [xm+.011,y+s*.008,z+.006],[xm-.011,y+s*.008,z+.006]],cyan);
        }
      }
    }
  } else {
    // Open paired rails leave the center unobstructed along most of the span.
    const railY = x => .034+.117*Math.sin(Math.PI*(x+1)/2);
    const railZ = x => .026*Math.cos(Math.PI*x/2);
    for (const s of [-1,1]) {
      const path = Array.from({length:25},(_,i)=>{
        const x=-1+i*(2/24);
        return [x,s*railY(x),railZ(x)];
      });
      tube(path,.018,.023,pale,8);
      tube(path.map(([x,y,z])=>[x,y+s*.013,z]),.004,.009,gold);
      tube(path.map(([x,y,z])=>[x,y,z-.019]),.009,.009,dark);
      for (let i=1;i<24;i+=2) {
        const [x,y,z]=path[i];
        for (const d of [-1,1]) {
          const zz=z+d*.0235;
          const q=[[x-.018,y-.006,zz],[x+.018,y-.006,zz],
            [x+.018,y+.006,zz],[x-.018,y+.006,zz]];
          face(d>0?q:q.reverse(),cyan);
        }
      }
    }
    // Short tapered bridges at the ends and a central coupling.
    for (const x of [-.94,0,.94]) {
      const y=railY(x), z=railZ(x);
      const half=x===0?.012:.021;
      const a=[x-half,-y,z], b=[x+half,-y,z], c=[x+half,y,z], d=[x-half,y,z];
      const low=p=>[p[0],p[1],p[2]-.012];
      face([a,b,c,d],pearl);
      face([low(d),low(c),low(b),low(a)],dark);
      for (const [p,q] of [[a,b],[b,c],[c,d],[d,a]]) face([p,low(p),low(q),q],gold);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
