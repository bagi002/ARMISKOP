import { postColor, postIcon, postShortLabel } from '../../utils/governmentUi';

function initialsOf(holder) {
  return `${holder.firstName?.[0] ?? ''}${holder.lastName?.[0] ?? ''}`.toUpperCase();
}

function Seat({ post, managed, onOpen }) {
  const { holder } = post;
  return (
    <button
      type="button"
      className={`gov-seat-card ${post.isPremier ? 'premier' : ''} ${holder ? '' : 'vacant'}`}
      style={{ '--gov-color': postColor(post.post) }}
      onClick={() => onOpen(post.post)}
      title={`${post.label}: ${holder ? holder.fullName : 'prazno'}`}
    >
      <span className="gov-seat-avatar">
        {holder ? initialsOf(holder) : <span className="gov-seat-plus">+</span>}
        <span className="gov-seat-icon" aria-hidden="true">{postIcon(post.post)}</span>
      </span>
      <span className="gov-seat-role">{postShortLabel(post.post)}</span>
      <span className="gov-seat-name">{holder ? holder.fullName : 'Prazno'}</span>
      {managed ? <span className="gov-seat-badge">Upravlja</span> : null}
    </button>
  );
}

// Simbolican prikaz vlade (REQ-SW-311): premijer na vrhu, ministri ispod; klik otvara funkciju.
function GovernmentChart({ record, onOpen }) {
  const [premier, ...ministries] = record.posts;
  return (
    <section className="gov-chart">
      <header className="gov-chart-head">
        <h2>Vlada drzave {record.state.name}</h2>
        <small className="muted-text">Klikni na funkciju da vidis nosioca, imenujes ga ili podesis opcije mandata.</small>
      </header>
      <div className="gov-chart-premier">
        <Seat post={premier} managed={Boolean(record.managed?.[premier.post])} onOpen={onOpen} />
      </div>
      <div className="gov-chart-branch" aria-hidden="true" />
      <div className="gov-chart-ministries">
        {ministries.map((post) => (
          <Seat key={post.post} post={post} managed={Boolean(record.managed?.[post.post])} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

export default GovernmentChart;
