// Binarni min-heap; jednaki prioriteti se razresavaju redosledom ubacivanja.
class PriorityQueue {
  constructor() {
    this.priorities = [];
    this.values = [];
    this.orders = [];
    this.counter = 0;
  }

  get size() {
    return this.values.length;
  }

  isBefore(left, right) {
    return this.priorities[left] < this.priorities[right]
      || (this.priorities[left] === this.priorities[right] && this.orders[left] < this.orders[right]);
  }

  swap(left, right) {
    [this.priorities[left], this.priorities[right]] = [this.priorities[right], this.priorities[left]];
    [this.values[left], this.values[right]] = [this.values[right], this.values[left]];
    [this.orders[left], this.orders[right]] = [this.orders[right], this.orders[left]];
  }

  push(value, priority) {
    this.priorities.push(priority);
    this.values.push(value);
    this.orders.push(this.counter);
    this.counter += 1;
    let index = this.values.length - 1;

    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.isBefore(index, parent)) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop() {
    const top = this.values[0];
    const last = this.values.length - 1;
    this.swap(0, last);
    this.priorities.pop();
    this.values.pop();
    this.orders.pop();
    let index = 0;

    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < this.values.length && this.isBefore(left, smallest)) smallest = left;
      if (right < this.values.length && this.isBefore(right, smallest)) smallest = right;
      if (smallest === index) break;
      this.swap(index, smallest);
      index = smallest;
    }

    return top;
  }
}

export { PriorityQueue };
