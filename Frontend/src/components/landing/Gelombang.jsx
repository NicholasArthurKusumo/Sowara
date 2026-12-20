import { useEffect, useRef, useState } from 'react'

const ATAS = [
  [15, 265], [38, 325], [62, 290], [86, 243], [108, 205], [138, 232], [165, 238], [190, 196], [212, 236], [240, 258],
  [272, 236], [300, 225], [322, 180], [352, 196], [388, 170], [412, 140], [440, 105], [476, 120], [516, 145], [548, 90],
  [580, 118], [606, 88], [632, 112], [656, 140], [686, 105], [724, 38], [760, 50], [800, 68], [838, 78], [864, 18],
  [896, 40], [925, 75],
].map(([x, y]) => [(x / 920) * 100, 0.3 + (0.55 * (y - 18)) / 307])

const BAWAH = [
  [70, 960], [110, 985], [150, 1000], [200, 975], [255, 990], [300, 972], [345, 926], [385, 942], [420, 955], [448, 964],
  [500, 930], [545, 918], [580, 944], [650, 940], [690, 946], [720, 926], [745, 906], [770, 878], [832, 934], [885, 924],
  [910, 900], [940, 880], [972, 858], [1012, 878], [1050, 914], [1105, 890], [1135, 874], [1165, 830], [1210, 880],
  [1240, 858], [1280, 876], [1315, 860], [1350, 880], [1376, 840], [1410, 870],
].map(([x, y]) => [((x - 150) / 1300) * 100, 0.3 + (0.55 * (1000 - y)) / 170])

function Batang({ bawah }) {
  return (bawah ? BAWAH : ATAS).map(([x, d], i) => {
    const geser = `${(d * 125).toFixed(1)}cqh`
    return (
      <span
        key={i}
        className="batang"
        style={{
          left: `calc(${x.toFixed(2)}% ${bawah ? '+' : '-'} ${geser} - var(--tebal) / 2)`,
          [bawah ? 'bottom' : 'top']: `${(d * -25).toFixed(1)}cqh`,
          height: `${(d * 177).toFixed(1)}cqh`,
          animationDelay: `${-((i * 0.37) % 2.4).toFixed(2)}s`,
        }}
      />
    )
  })
}

export default function Gelombang({ bawah = false }) {
  const ref = useRef(null)
  const [jalan, setJalan] = useState(false)

  useEffect(() => {
    const pengamat = new IntersectionObserver(([e]) => setJalan(e.isIntersecting))
    pengamat.observe(ref.current)
    return () => pengamat.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`ombak ${bawah ? 'bawah h-[min(14svh,24vw)] min-h-20 w-full desk:min-h-8' : 'h-[min(20svh,34vw)] min-h-24 w-full md:w-[64%] desk:min-h-10'} desk:h-auto desk:flex-1`}
      data-jalan={jalan ? '' : undefined}
      aria-hidden="true"
    >
      <div className="absolute inset-0 text-green">
        <Batang bawah={bawah} />
      </div>
      <div className="lapis-pink absolute inset-0 text-pink">
        <Batang bawah={bawah} />
      </div>
    </div>
  )
}
