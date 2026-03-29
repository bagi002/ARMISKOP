function TopStatesPanel({ title, states, valueFormatter, valueLabel }) {
  return (
    <article className="panel-card top-states-panel">
      <h2>{title}</h2>
      <table className="ranking-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Drzava</th>
            <th scope="col">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {states.length > 0 ? (
            states.map((state, index) => (
              <tr key={state.id}>
                <td>{index + 1}</td>
                <td>{state.name}</td>
                <td>{valueFormatter(state)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={3}>-</td>
            </tr>
          )}
        </tbody>
      </table>
    </article>
  );
}

export default TopStatesPanel;
