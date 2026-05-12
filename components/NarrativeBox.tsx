import type { CountryTradeResult } from "@/types/domain";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { generateNarrative } from "@/lib/narrative/generate";

export function NarrativeBox({ result }: { result: CountryTradeResult }) {
  const text = generateNarrative(result);
  return (
    <Card className="bg-gradient-to-br from-[#00aeef]/5 to-white">
      <CardHeader>
        <CardTitle>Executive narrative</CardTitle>
      </CardHeader>
      <CardBody>
        <p className="text-base leading-relaxed text-slate-800">{text}</p>
      </CardBody>
    </Card>
  );
}
