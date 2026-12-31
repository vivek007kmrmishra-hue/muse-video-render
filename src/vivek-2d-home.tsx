import React from 'react';
import {AbsoluteFill} from 'remotion';

const S = '#24324a'; // outline
const sw = 7;

const Cloud: React.FC<{x:number;y:number;s?:number;o?:number}> = ({x,y,s=1,o=1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o} fill="#ffffff">
    <ellipse cx="0" cy="0" rx="95" ry="42"/>
    <ellipse cx="-58" cy="12" rx="62" ry="32"/>
    <ellipse cx="58" cy="12" rx="68" ry="34"/>
    <ellipse cx="2" cy="-28" rx="58" ry="40"/>
  </g>
);

const Tree: React.FC<{x:number;y:number;s?:number}> = ({x,y,s=1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="8" cy="8" rx="105" ry="20" fill="#000" opacity="0.14"/>
    <path d="M-14 0 C-10 -90 -8 -150 -4 -215 L18 -215 C20 -145 22 -80 26 0 Z" fill="#8a5a3b" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
    <path d="M4 -150 C-45 -185 -75 -205 -98 -245 M10 -175 C48 -205 72 -230 88 -268" fill="none" stroke="#8a5a3b" strokeWidth="20" strokeLinecap="round"/>
    <g stroke={S} strokeWidth={sw}>
      <circle cx="-88" cy="-268" r="78" fill="#2f9e5f"/>
      <circle cx="82" cy="-292" r="86" fill="#35b06a"/>
      <circle cx="0" cy="-345" r="105" fill="#43c177"/>
      <circle cx="-48" cy="-300" r="72" fill="#4cc982"/>
      <circle cx="55" cy="-330" r="68" fill="#57d18c"/>
    </g>
    <g fill="#ffffff" opacity="0.20">
      <ellipse cx="-42" cy="-372" rx="48" ry="22" transform="rotate(-18 -42 -372)"/>
      <ellipse cx="62" cy="-318" rx="34" ry="16" transform="rotate(-18 62 -318)"/>
    </g>
    <g fill="#ffcf4d" stroke={S} strokeWidth="4">
      <circle cx="-92" cy="-292" r="10"/><circle cx="34" cy="-382" r="10"/><circle cx="96" cy="-270" r="10"/><circle cx="-8" cy="-300" r="10"/>
    </g>
  </g>
);

const Bush: React.FC<{x:number;y:number;s?:number}> = ({x,y,s=1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="8" rx="92" ry="16" fill="#000" opacity="0.13"/>
    <g stroke={S} strokeWidth="6">
      <circle cx="-52" cy="-24" r="42" fill="#2f9e5f"/>
      <circle cx="0" cy="-48" r="52" fill="#3cb873"/>
      <circle cx="54" cy="-24" r="42" fill="#35a866"/>
    </g>
    <g fill="#ff7aa8" stroke={S} strokeWidth="3.5">
      <circle cx="-48" cy="-48" r="8"/><circle cx="8" cy="-72" r="8"/><circle cx="52" cy="-42" r="8"/><circle cx="-4" cy="-30" r="8"/>
    </g>
  </g>
);

const WindowUnit: React.FC<{x:number;y:number;w?:number;h?:number;arch?:boolean}> = ({x,y,w=128,h=168,arch=false}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-12" y="-12" width={w+24} height={h+24} rx={arch?70:20} fill="#ffffff" stroke={S} strokeWidth={sw}/>
    <rect x="0" y="0" width={w} height={h} rx={arch?58:12} fill="url(#glass)" stroke={S} strokeWidth="5"/>
    {/* curtains */}
    <path d={`M0 0 H${w*0.30} C${w*0.20} ${h*0.35} ${w*0.20} ${h*0.65} 0 ${h} Z`} fill="#ffb3c7" opacity="0.9"/>
    <path d={`M${w} 0 H${w*0.70} C${w*0.80} ${h*0.35} ${w*0.80} ${h*0.65} ${w} ${h} Z`} fill="#ffb3c7" opacity="0.9"/>
    <line x1={w/2} y1="2" x2={w/2} y2={h-2} stroke="#ffffff" strokeWidth="8"/>
    <line x1="2" y1={h/2} x2={w-2} y2={h/2} stroke="#ffffff" strokeWidth="7"/>
    <path d={`M${w*0.18} ${h*0.82} L${w*0.48} ${h*0.16} L${w*0.64} ${h*0.16} L${w*0.34} ${h*0.82} Z`} fill="#ffffff" opacity="0.35"/>
    {/* flower box */}
    <rect x="-8" y={h+14} width={w+16} height="30" rx="12" fill="#b56545" stroke={S} strokeWidth="5"/>
    <g fill="#ff7aa8" stroke={S} strokeWidth="3">
      <circle cx={w*0.18} cy={h+12} r="11"/><circle cx={w*0.42} cy={h+8} r="12"/><circle cx={w*0.66} cy={h+12} r="11"/><circle cx={w*0.86} cy={h+9} r="10"/>
    </g>
    <g fill="#3cb873"><ellipse cx={w*0.30} cy={h+14} rx="16" ry="8"/><ellipse cx={w*0.56} cy={h+14} rx="16" ry="8"/><ellipse cx={w*0.76} cy={h+15} rx="15" ry="8"/></g>
  </g>
);

const Vivek: React.FC<{x:number;y:number;s?:number}> = ({x,y,s=1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="6" rx="58" ry="13" fill="#000" opacity="0.18"/>
    {/* legs / trouser */}
    <path d="M-30 -128 L-8 -128 L-12 -18 L-38 -18 Z" fill="#2b3a67" stroke={S} strokeWidth="6" strokeLinejoin="round"/>
    <path d="M8 -128 L32 -128 L40 -18 L14 -18 Z" fill="#34477c" stroke={S} strokeWidth="6" strokeLinejoin="round"/>
    {/* shoes */}
    <path d="M-42 -20 H-8 C4 -20 8 -12 8 -4 L8 0 H-46 C-50 -8 -48 -16 -42 -20Z" fill="#ffffff" stroke={S} strokeWidth="5" strokeLinejoin="round"/>
    <path d="M12 -20 H42 C54 -20 58 -12 58 -4 L58 0 H8 C8 -10 8 -17 12 -20Z" fill="#ffffff" stroke={S} strokeWidth="5" strokeLinejoin="round"/>
    <rect x="-46" y="-8" width="54" height="8" fill="#ff5964"/><rect x="8" y="-8" width="50" height="8" fill="#ff5964"/>
    {/* left arm down */}
    <path d="M-44 -218 C-72 -190 -78 -158 -70 -126" fill="none" stroke="#c68642" strokeWidth="24" strokeLinecap="round"/>
    <path d="M-44 -218 C-72 -190 -78 -158 -70 -126" fill="none" stroke={S} strokeWidth="30" strokeLinecap="round" opacity="0.0"/>
    {/* right arm waving */}
    <path d="M44 -218 C76 -248 88 -282 86 -318" fill="none" stroke="#c68642" strokeWidth="24" strokeLinecap="round"/>
    <circle cx="87" cy="-326" r="17" fill="#c68642" stroke={S} strokeWidth="5"/>
    {/* t-shirt */}
    <path d="M-48 -238 C-30 -252 30 -252 48 -238 L66 -196 L42 -184 L42 -122 L-42 -122 L-42 -184 L-66 -196 Z" fill="url(#shirt)" stroke={S} strokeWidth="6" strokeLinejoin="round"/>
    <path d="M-24 -246 C-12 -232 12 -232 24 -246 C14 -258 -14 -258 -24 -246Z" fill="#ffffff" stroke={S} strokeWidth="5"/>
    <circle cx="0" cy="-180" r="22" fill="#ffffff" opacity="0.92"/>
    <path d="M-13 -180 L0 -194 L13 -180 L0 -166 Z" fill="#ff5964"/>
    {/* neck + head */}
    <rect x="-13" y="-272" width="26" height="34" rx="10" fill="#b9773f" stroke={S} strokeWidth="5"/>
    <ellipse cx="0" cy="-318" rx="52" ry="58" fill="#c68642" stroke={S} strokeWidth="6"/>
    <circle cx="-49" cy="-314" r="10" fill="#c68642" stroke={S} strokeWidth="5"/>
    <circle cx="49" cy="-314" r="10" fill="#c68642" stroke={S} strokeWidth="5"/>
    {/* hair */}
    <path d="M-54 -330 C-56 -386 -18 -402 4 -398 C42 -402 58 -374 54 -328 C40 -352 22 -344 8 -358 C-8 -342 -34 -350 -54 -330Z" fill="#1d2433" stroke={S} strokeWidth="6" strokeLinejoin="round"/>
    {/* face */}
    <path d="M-34 -330 C-26 -336 -16 -336 -9 -331 M12 -331 C20 -336 30 -336 37 -330" fill="none" stroke={S} strokeWidth="6" strokeLinecap="round"/>
    <ellipse cx="-21" cy="-314" rx="7" ry="10" fill="#1d2433"/>
    <ellipse cx="25" cy="-314" rx="7" ry="10" fill="#1d2433"/>
    <circle cx="-18" cy="-318" r="2.6" fill="#fff"/><circle cx="28" cy="-318" r="2.6" fill="#fff"/>
    <path d="M2 -306 C-2 -296 -2 -290 5 -287" fill="none" stroke="#8a5427" strokeWidth="5" strokeLinecap="round"/>
    <path d="M-20 -272 C-6 -258 18 -258 30 -274" fill="none" stroke={S} strokeWidth="6" strokeLinecap="round"/>
    <ellipse cx="-36" cy="-288" rx="12" ry="7" fill="#ff9e9e" opacity="0.55"/>
    <ellipse cx="40" cy="-288" rx="12" ry="7" fill="#ff9e9e" opacity="0.55"/>
    <circle cx="-70" cy="-120" r="16" fill="#c68642" stroke={S} strokeWidth="5"/>
  </g>
);

export const Vivek2DHome: React.FC = () => (
  <AbsoluteFill style={{background:'#bfe9ff'}}>
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5ec8f8"/><stop offset="55%" stopColor="#aee6ff"/><stop offset="100%" stopColor="#e8f9ff"/>
        </linearGradient>
        <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7ed957"/><stop offset="100%" stopColor="#2f9e5f"/>
        </linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff3d6"/><stop offset="100%" stopColor="#ffd9a0"/>
        </linearGradient>
        <linearGradient id="wallSide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2c98d"/><stop offset="100%" stopColor="#dfa866"/>
        </linearGradient>
        <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff7a59"/><stop offset="100%" stopColor="#d64541"/>
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9f2ff"/><stop offset="55%" stopColor="#6fc7e8"/><stop offset="100%" stopColor="#3d8fc4"/>
        </linearGradient>
        <linearGradient id="door" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2ec4b6"/><stop offset="100%" stopColor="#128091"/>
        </linearGradient>
        <linearGradient id="shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd23f"/><stop offset="100%" stopColor="#ff9f1c"/>
        </linearGradient>
        <linearGradient id="path" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f4e3c1"/><stop offset="100%" stopColor="#d9b77c"/>
        </linearGradient>
      </defs>

      {/* sky */}
      <rect width="1080" height="1920" fill="url(#sky)"/>
      <circle cx="918" cy="178" r="92" fill="#ffd23f" stroke={S} strokeWidth={sw}/>
      <circle cx="918" cy="178" r="122" fill="none" stroke="#ffd23f" strokeWidth="14" opacity="0.45" strokeDasharray="4 26" strokeLinecap="round"/>
      <Cloud x={190} y={170} s={1.05}/>
      <Cloud x={560} y={110} s={0.72} o={0.92}/>
      <Cloud x={850} y={360} s={0.82} o={0.9}/>
      <Cloud x={150} y={390} s={0.62} o={0.88}/>
      <g fill="none" stroke={S} strokeWidth="6" strokeLinecap="round" opacity="0.75">
        <path d="M330 300 q18 -18 36 0 q18 -18 36 0"/>
        <path d="M650 250 q14 -14 28 0 q14 -14 28 0"/>
        <path d="M760 470 q12 -12 24 0 q12 -12 24 0"/>
      </g>

      {/* distant skyline + hills */}
      <g fill="#9fd8ef" opacity="0.75">
        <rect x="-20" y="980" width="150" height="470" rx="18"/>
        <rect x="120" y="1060" width="120" height="390" rx="16"/>
        <rect x="880" y="1010" width="150" height="440" rx="18"/>
        <rect x="790" y="1110" width="110" height="340" rx="16"/>
      </g>
      <path d="M0 1370 C180 1260 330 1330 520 1300 C720 1270 880 1335 1080 1285 L1080 1920 L0 1920Z" fill="#8fe388" opacity="0.8"/>

      {/* ground */}
      <path d="M0 1452 C260 1408 820 1408 1080 1452 L1080 1920 L0 1920Z" fill="url(#grass)"/>
      <ellipse cx="560" cy="1468" rx="430" ry="42" fill="#000" opacity="0.14"/>

      {/* side wall (depth) */}
      <polygon points="820,650 922,716 922,1452 820,1452" fill="url(#wallSide)" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
      <g transform="translate(848 850) skewY(18)">
        <rect width="52" height="118" rx="12" fill="url(#glass)" stroke="#ffffff" strokeWidth="8"/>
        <line x1="26" y1="0" x2="26" y2="118" stroke="#ffffff" strokeWidth="6"/>
      </g>
      <g transform="translate(848 1120) skewY(18)">
        <rect width="52" height="118" rx="12" fill="url(#glass)" stroke="#ffffff" strokeWidth="8"/>
        <line x1="26" y1="0" x2="26" y2="118" stroke="#ffffff" strokeWidth="6"/>
      </g>

      {/* main house body */}
      <rect x="238" y="640" width="584" height="812" rx="26" fill="url(#wall)" stroke={S} strokeWidth={sw}/>
      {/* brick detail lines */}
      <g stroke="#e8b978" strokeWidth="4" opacity="0.55">
        <path d="M262 760 H798 M262 900 H798 M262 1040 H798 M262 1180 H798 M262 1320 H798"/>
      </g>
      {/* floor band */}
      <rect x="238" y="1018" width="584" height="30" fill="#ffffff" stroke={S} strokeWidth="5"/>

      {/* chimney */}
      <rect x="688" y="392" width="86" height="190" rx="12" fill="#c96f4a" stroke={S} strokeWidth={sw}/>
      <rect x="672" y="366" width="118" height="42" rx="12" fill="#a9502f" stroke={S} strokeWidth={sw}/>
      <g fill="#ffffff" opacity="0.85">
        <circle cx="736" cy="322" r="20"/><circle cx="756" cy="288" r="26"/><circle cx="782" cy="250" r="32"/>
      </g>

      {/* gable wall + side roof plane */}
      <polygon points="238,672 530,508 822,672" fill="url(#wall)" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
      <polygon points="820,650 884,668 958,724 922,716" fill="#c93f3a" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
      {/* roof */}
      <polygon points="176,668 530,408 884,668 958,756 530,508 102,756" fill="url(#roof)" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
      <polygon points="176,668 530,408 884,668 822,672 530,508 238,672" fill="#ff8f6b" opacity="0.55"/>
      <g fill="none" stroke="#b93a35" strokeWidth="6" opacity="0.65">
        <path d="M286 606 L530 438 L774 606"/>
        <path d="M222 652 L530 446 L838 652"/>
      </g>
      {/* gable circle window */}
      <circle cx="530" cy="612" r="54" fill="#ffffff" stroke={S} strokeWidth={sw}/>
      <circle cx="530" cy="612" r="40" fill="url(#glass)" stroke={S} strokeWidth="5"/>
      <path d="M530 572 V652 M490 612 H570" stroke="#ffffff" strokeWidth="8"/>
      <path d="M508 640 L540 584 L554 584 L522 640Z" fill="#fff" opacity="0.4"/>

      {/* upper windows + balcony */}
      <WindowUnit x={306} y={742} w={124} h={164} arch/>
      <WindowUnit x={630} y={742} w={124} h={164} arch/>
      {/* balcony centre */}
      <g>
        <rect x="468" y="742" width="124" height="196" rx="58" fill="#ffffff" stroke={S} strokeWidth={sw}/>
        <rect x="480" y="754" width="100" height="172" rx="46" fill="url(#glass)" stroke={S} strokeWidth="5"/>
        <line x1="530" y1="756" x2="530" y2="924" stroke="#fff" strokeWidth="8"/>
        <path d="M496 900 L534 786 L550 786 L512 900Z" fill="#fff" opacity="0.35"/>
        <rect x="438" y="930" width="184" height="26" rx="12" fill="#ffffff" stroke={S} strokeWidth="6"/>
        <g stroke={S} strokeWidth="7" strokeLinecap="round">
          <path d="M462 956 V1014 M500 956 V1014 M538 956 V1014 M576 956 V1014 M606 956 V1014"/>
        </g>
        <rect x="438" y="1004" width="184" height="22" rx="11" fill="#2ec4b6" stroke={S} strokeWidth="6"/>
        <g fill="#ff7aa8" stroke={S} strokeWidth="3.5"><circle cx="470" cy="928" r="11"/><circle cx="530" cy="920" r="12"/><circle cx="592" cy="928" r="11"/></g>
      </g>

      {/* name plaque */}
      <g transform="translate(530 1086)">
        <rect x="-150" y="-34" width="300" height="68" rx="34" fill="#24324a" stroke="#ffffff" strokeWidth="6"/>
        <text x="0" y="12" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="34" letterSpacing="2" fill="#ffd23f">VIVEK'S HOME</text>
      </g>

      {/* lower windows */}
      <WindowUnit x={292} y={1160} w={132} h={172}/>
      <WindowUnit x={636} y={1160} w={132} h={172}/>

      {/* porch roof */}
      <polygon points="420,1168 640,1168 676,1218 384,1218" fill="url(#roof)" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
      <rect x="408" y="1218" width="22" height="196" rx="10" fill="#ffffff" stroke={S} strokeWidth="5"/>
      <rect x="630" y="1218" width="22" height="196" rx="10" fill="#ffffff" stroke={S} strokeWidth="5"/>

      {/* door */}
      <g>
        <rect x="462" y="1218" width="136" height="234" rx="64" fill="#ffffff" stroke={S} strokeWidth={sw}/>
        <rect x="474" y="1230" width="112" height="222" rx="54" fill="url(#door)" stroke={S} strokeWidth="5"/>
        <rect x="496" y="1258" width="68" height="82" rx="32" fill="url(#glass)" stroke="#ffffff" strokeWidth="7"/>
        <path d="M508 1328 L540 1272 L552 1272 L520 1328Z" fill="#fff" opacity="0.4"/>
        <rect x="496" y="1368" width="68" height="58" rx="16" fill="none" stroke="#0b5d68" strokeWidth="6"/>
        <circle cx="572" cy="1352" r="11" fill="#ffd23f" stroke={S} strokeWidth="5"/>
        {/* hanging lamp */}
        <line x1="530" y1="1218" x2="530" y2="1244" stroke={S} strokeWidth="6"/>
        <circle cx="530" cy="1256" r="15" fill="#ffe66d" stroke={S} strokeWidth="5"/>
      </g>

      {/* steps */}
      <rect x="438" y="1452" width="184" height="30" rx="12" fill="#ffffff" stroke={S} strokeWidth="6"/>
      <rect x="414" y="1482" width="232" height="32" rx="12" fill="#e8eef5" stroke={S} strokeWidth="6"/>

      {/* AC unit on wall */}
      <g transform="translate(698 1064)">
        <rect width="76" height="56" rx="12" fill="#e8eef5" stroke={S} strokeWidth="5"/>
        <circle cx="38" cy="28" r="17" fill="none" stroke={S} strokeWidth="5"/>
        <path d="M38 12 V44 M22 28 H54" stroke={S} strokeWidth="4"/>
      </g>

      {/* path */}
      <polygon points="452,1514 608,1514 700,1920 360,1920" fill="url(#path)" stroke={S} strokeWidth={sw} strokeLinejoin="round"/>
      <g stroke="#c9a35f" strokeWidth="6" opacity="0.8">
        <path d="M440 1590 H622 M424 1680 H640 M402 1780 H664"/>
        <path d="M530 1514 L530 1920"/>
      </g>

      {/* fence */}
      <g fill="#ffffff" stroke={S} strokeWidth="5" strokeLinejoin="round">
        {[36,104,172].map(x=><path key={x} d={`M${x} 1510 L${x+24} 1478 L${x+48} 1510 L${x+48} 1606 L${x} 1606Z`}/>)}
        {[884,952,1020].map(x=><path key={x} d={`M${x} 1510 L${x+24} 1478 L${x+48} 1510 L${x+48} 1606 L${x} 1606Z`}/>)}
      </g>
      <rect x="20" y="1544" width="220" height="20" rx="10" fill="#ffffff" stroke={S} strokeWidth="5"/>
      <rect x="868" y="1544" width="220" height="20" rx="10" fill="#ffffff" stroke={S} strokeWidth="5"/>

      {/* trees + bushes */}
      <Tree x={128} y={1564} s={0.92}/>
      <Tree x={968} y={1584} s={0.78}/>
      <Bush x={300} y={1486} s={0.95}/>
      <Bush x={762} y={1486} s={0.95}/>
      <Bush x={176} y={1660} s={0.72}/>
      <Bush x={902} y={1680} s={0.72}/>

      {/* flower beds + grass tufts */}
      <g>
        {[[250,1580],[320,1640],[210,1740],[800,1580],[860,1660],[790,1760],[150,1840],[930,1850]].map(([x,y],i)=>(
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 0 C-6 -26 -16 -36 -28 -44 M0 0 C0 -30 4 -44 12 -56 M0 0 C8 -24 18 -34 30 -40" fill="none" stroke="#1e7a46" strokeWidth="7" strokeLinecap="round"/>
            <circle cx="-28" cy="-48" r="11" fill={i%2?'#ffd23f':'#ff7aa8'} stroke={S} strokeWidth="3.5"/>
            <circle cx="14" cy="-60" r="11" fill={i%2?'#ff7aa8':'#ffffff'} stroke={S} strokeWidth="3.5"/>
            <circle cx="32" cy="-44" r="10" fill="#ffd23f" stroke={S} strokeWidth="3.5"/>
          </g>
        ))}
      </g>

      {/* props: football + dumbbell + plant pots */}
      <g transform="translate(330 1548)">
        <ellipse cx="4" cy="44" rx="48" ry="12" fill="#000" opacity="0.16"/>
        <circle r="44" fill="#ffffff" stroke={S} strokeWidth="6"/>
        <polygon points="0,-18 17,-6 11,14 -11,14 -17,-6" fill="#24324a"/>
        <path d="M0 -44 V-18 M38 -24 L17 -6 M30 32 L11 14 M-30 32 L-11 14 M-38 -24 L-17 -6" stroke={S} strokeWidth="5"/>
      </g>
      <g transform="translate(218 1832)">
        <ellipse cx="0" cy="34" rx="62" ry="11" fill="#000" opacity="0.16"/>
        <rect x="-48" y="-8" width="96" height="16" rx="8" fill="#5b6b82" stroke={S} strokeWidth="5"/>
        <rect x="-72" y="-34" width="30" height="68" rx="12" fill="#24324a" stroke={S} strokeWidth="5"/>
        <rect x="42" y="-34" width="30" height="68" rx="12" fill="#24324a" stroke={S} strokeWidth="5"/>
        <rect x="-52" y="-24" width="20" height="48" rx="9" fill="#ff5964" stroke={S} strokeWidth="5"/>
        <rect x="32" y="-24" width="20" height="48" rx="9" fill="#ff5964" stroke={S} strokeWidth="5"/>
      </g>
      <g transform="translate(408 1478)">
        <path d="M-30 0 H30 L22 52 H-22Z" fill="#c96f4a" stroke={S} strokeWidth="5" strokeLinejoin="round"/>
        <path d="M0 0 C-4 -34 -18 -48 -34 -58 M0 0 C2 -38 10 -54 24 -66 M0 0 C0 -30 -2 -48 -8 -64" fill="none" stroke="#2f9e5f" strokeWidth="8" strokeLinecap="round"/>
      </g>
      <g transform="translate(656 1478)">
        <path d="M-30 0 H30 L22 52 H-22Z" fill="#c96f4a" stroke={S} strokeWidth="5" strokeLinejoin="round"/>
        <path d="M0 0 C-4 -34 -18 -48 -34 -58 M0 0 C2 -38 10 -54 24 -66 M0 0 C0 -30 -2 -48 -8 -64" fill="none" stroke="#2f9e5f" strokeWidth="8" strokeLinecap="round"/>
      </g>

      {/* Vivek at door for scale */}
      <Vivek x={704} y={1712} s={0.82}/>

      {/* soft vignette */}
      <rect width="1080" height="1920" fill="none" stroke="#24324a" strokeWidth="0"/>
    </svg>
  </AbsoluteFill>
);
