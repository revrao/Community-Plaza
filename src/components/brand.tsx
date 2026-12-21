import Link from "next/link";

export function Brand({ href }: { href: "/" | "/demo" }) {
  return (
    <Link className="brand" href={href}>
      <img
        src="/images/brand/logo.svg"
        alt="Community Plaza"
        width={1640}
        height={660}
      />
    </Link>
  );
}
