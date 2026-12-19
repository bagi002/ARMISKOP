import { useState } from 'react';
import { Chip, GameButton, GamePanel, StatTile, Tooltip } from '..';

const VARIANTS = [
  { key: 'primary', label: 'Primarno' },
  { key: 'secondary', label: 'Obično' },
  { key: 'ghost', label: 'Nenametljivo' },
  { key: 'danger', label: 'Opasno' }
];

// Pregled komponenti: dugmad u svim stanjima, oznake, paneli i statističke pločice (REQ-SW-571, REQ-SW-952, samo dev).
function ShowcaseBasics() {
  const [isSaving, setSaving] = useState(false);
  const save = () => {
    setSaving(true);
    setTimeout(() => setSaving(false), 2500);
  };
  return (
    <>
      <GamePanel main eyebrow="GamePanel main" title="Glavni panel">
        <p>U Štabu ima mrežu karte i zasječen ugao, u Atlasu je miran. Ekran ima najviše jedan glavni panel.</p>
        <div className="ui-showcase-row">
          <GameButton variant="primary" shortcut="Enter">Završi potez</GameButton>
          <GameButton variant="primary" busy={isSaving} busyLabel="Čuvanje..." onClick={save}>Sačuvaj (probaj)</GameButton>
        </div>
      </GamePanel>
      <GamePanel eyebrow="GameButton" title="Dugmad">
        {VARIANTS.map(({ key, label }) => (
          <div className="ui-showcase-row" key={key}>
            <GameButton variant={key}>{label}</GameButton>
            <GameButton variant={key} size="small">Malo</GameButton>
            <GameButton variant={key} disabled>Isključeno</GameButton>
            <GameButton variant={key} busy>Zauzeto</GameButton>
          </div>
        ))}
        <div className="ui-showcase-row">
          <Tooltip content="Samo GM može mijenjati pravila bitaka.">
            <GameButton aria-disabled="true">Isključeno sa objašnjenjem</GameButton>
          </Tooltip>
        </div>
      </GamePanel>
      <GamePanel eyebrow="Chip" title="Oznake">
        <div className="ui-showcase-row">
          <Chip tone="gold">GM</Chip>
          <Chip tone="blue">GM multiplayer</Chip>
          <Chip tone="green">Saveznik</Chip>
          <Chip tone="red">U ratu</Chip>
          <Chip tone="ai">AI</Chip>
          <Chip>Neutralno</Chip>
          <Chip color="#4f8cff">Ana</Chip>
          <Chip color="#7a1f1f">Boris (tamna boja)</Chip>
        </div>
      </GamePanel>
      <div className="ui-showcase-grid">
        <StatTile label="Budžet" value="€ 1,24 mlrd" hint="▲ 4,2% ovaj potez" trend="up" tone="gold" />
        <StatTile label="Vojska" value="48 210" hint="▼ 1 300 gubici" trend="down" tone="red" />
        <StatTile label="Teritorija" value="42 000 km²" tone="green" />
        <StatTile label="Aktivni ratovi" value="1" tone="blue" />
      </div>
      <div className="ui-showcase-grid">
        <GamePanel eyebrow="Accent gold" title="Dosije" accent="gold"><p>Panel sa oker akcentom lijevo.</p></GamePanel>
        <GamePanel eyebrow="Accent green" title="Saveznik" accent="green"><p>Panel za svoje i savezničke snage.</p></GamePanel>
        <GamePanel eyebrow="Accent red" title="Neprijatelj" accent="red"><p>Panel za protivnika i opasnost.</p></GamePanel>
      </div>
    </>
  );
}

export default ShowcaseBasics;
