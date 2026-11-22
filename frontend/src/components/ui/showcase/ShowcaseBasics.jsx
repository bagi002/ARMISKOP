import { Chip, GameButton, GamePanel, StatTile, Tooltip } from '..';

// Pregled komponenti: dugmad, cipovi, paneli i statisticke plocice (REQ-SW-571, samo dev).
function ShowcaseBasics() {
  return (
    <>
      <GamePanel eyebrow="GameButton" title="Dugmad">
        <div className="ui-showcase-row">
          <GameButton variant="primary" shortcut="Enter">Sledeci potez</GameButton>
          <GameButton>Sekundarno</GameButton>
          <GameButton variant="ghost">Ghost</GameButton>
          <GameButton variant="danger">Obrisi</GameButton>
          <GameButton disabled>Nedostupno</GameButton>
          <GameButton size="small">Malo</GameButton>
          <Tooltip content="Samo GM moze mijenjati pravila bitaka.">
            <GameButton aria-disabled="true">🔒 Pravila bitke</GameButton>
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
          <Chip color="#e5534b">Boris</Chip>
        </div>
      </GamePanel>
      <div className="ui-showcase-grid">
        <StatTile label="Budzet" value="€ 1,24 mlrd" hint="▲ 4,2% ovaj potez" trend="up" tone="gold" />
        <StatTile label="Vojska" value="48 210" hint="▼ 1 300 gubici" trend="down" tone="red" />
        <StatTile label="Teritorija" value="42 000 km²" tone="green" />
        <StatTile label="Aktivni ratovi" value="1" tone="blue" />
      </div>
      <div className="ui-showcase-grid">
        <GamePanel eyebrow="Accent gold" title="Dosije" accent="gold"><p>Panel sa zlatnim akcentom lijevo.</p></GamePanel>
        <GamePanel eyebrow="Accent green" title="Saveznik" accent="green"><p>Panel za svoje i savezničke snage.</p></GamePanel>
        <GamePanel eyebrow="Accent red" title="Neprijatelj" accent="red"><p>Panel za protivnika i opasnost.</p></GamePanel>
      </div>
    </>
  );
}

export default ShowcaseBasics;
