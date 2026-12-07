import { Controller, Get, Module } from '@nestjs/common';

export interface FaqItem {
  id: string;
  topic:
    | 'Booking'
    | 'Payments'
    | 'Cancellations'
    | 'Grooming Preparation'
    | 'Boarding Preparation'
    | 'Veterinary Visit Preparation';
  question: string;
  answer: string;
}

const FAQ_DATA: FaqItem[] = [
  {
    id: 'booking-1',
    topic: 'Booking',
    question: 'How do I book an appointment on PawCare Hub?',
    answer:
      'First create or log into your Pet Owner account and register at least one pet profile. Then browse Veterinary, Grooming, or Boarding services, select your pet, choose an open future time slot, and confirm your booking.',
  },
  {
    id: 'booking-2',
    topic: 'Booking',
    question: 'Can two customers book the same time slot at once?',
    answer:
      'No. PawCare Hub enforces atomic database transactions and unique slot locks so only one customer can reserve a specific provider time slot.',
  },
  {
    id: 'payment-1',
    topic: 'Payments',
    question: 'How does sandbox payment checkout work?',
    answer:
      'All online payments operate in sandbox (test) mode with no real money charged. After initiating checkout, the backend verifies the sandbox gateway confirmation before marking a booking as PAID and issuing a printable receipt.',
  },
  {
    id: 'payment-2',
    topic: 'Payments',
    question: 'Where can I view my payment history and download receipts?',
    answer:
      'Open the My Bookings or Payments view inside your Pet Owner portal to see all transactions, advance amounts, transaction references, and printable tax receipts.',
  },
  {
    id: 'cancel-1',
    topic: 'Cancellations',
    question: 'Can I cancel or reschedule an upcoming booking?',
    answer:
      'Yes. Pending or confirmed bookings can be cancelled prior to service start, which automatically releases the reserved time slot for other pet parents. You can also submit a reschedule request to move to another open slot.',
  },
  {
    id: 'grooming-1',
    topic: 'Grooming Preparation',
    question: 'How should I prepare my pet for a grooming session?',
    answer:
      'Give your pet a short walk before arrival, brush out major tangles if comfortable, and let Mini or our grooming staff know about any sensitive areas, skin allergies, or nail-trim preferences in your booking notes.',
  },
  {
    id: 'boarding-1',
    topic: 'Boarding Preparation',
    question: 'What should I pack for overnight pet boarding?',
    answer:
      'Bring your pet’s regular food portioned by meal to prevent tummy upset, any labeled medications, a favorite comfort blanket or toy, and confirm vaccinations are up to date.',
  },
  {
    id: 'vet-1',
    topic: 'Veterinary Visit Preparation',
    question: 'How should I prepare for a veterinary checkup?',
    answer:
      'Note any recent symptoms, appetite changes, or medications in the booking intake notes. Keep cats in secure carriers and dogs on a leash. For urgent emergencies, contact an emergency animal clinic directly—PawCare Hub is a scheduled care platform.',
  },
];

@Controller('faq')
export class FaqController {
  @Get()
  getFaqs() {
    return {
      topics: [
        'Booking',
        'Payments',
        'Cancellations',
        'Grooming Preparation',
        'Boarding Preparation',
        'Veterinary Visit Preparation',
      ],
      items: FAQ_DATA,
    };
  }
}

@Module({
  controllers: [FaqController],
})
export class FaqModule {}
