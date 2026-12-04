// Stand-in for @forge/resolver: keeps the defined functions so tests can call them directly.
export default class Resolver {
  constructor() {
    this.definitions = {};
  }

  define(name, fn) {
    this.definitions[name] = fn;
  }

  getDefinitions() {
    return this.definitions;
  }
}
