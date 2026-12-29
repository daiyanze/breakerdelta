export function format(): never {
  throw new Error("prettier is not in the bd-pipeline Worker: render emails without `pretty`");
}

export default {};
