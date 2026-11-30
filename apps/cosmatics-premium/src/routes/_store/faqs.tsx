import { createFileRoute, Link } from '@tanstack/react-router';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@project/components/ui/accordion';
import { useSite } from '../../lib/queries';
import { WhatsAppButton } from '../../components/store/WhatsApp';

export const Route = createFileRoute('/_store/faqs')({ head: () => ({ meta: [{ title: 'FAQs — COSMATICS PREMIUM' }] }), component: Faqs });

function Faqs() {
  const { settings } = useSite();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="eyebrow text-center">Help centre</p>
      <h1 className="display mt-2 text-center text-5xl">Frequently asked questions</h1>
      <Accordion type="single" collapsible className="mt-12">
        {settings.content.faqs.map((f, i) => <AccordionItem key={i} value={String(i)}><AccordionTrigger className="text-left font-serif text-xl">{f.q}</AccordionTrigger><AccordionContent className="whitespace-pre-line text-muted-foreground">{f.a}</AccordionContent></AccordionItem>)}
      </Accordion>
      <div className="mt-12 text-center text-sm text-muted-foreground">Still have questions? <Link to="/contact" className="underline">Contact us</Link><div className="mt-4"><WhatsAppButton kind="support" /></div></div>
    </div>
  );
}
