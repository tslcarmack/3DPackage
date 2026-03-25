import { ContainerTemplate } from '../types';

export const containerTemplates: ContainerTemplate[] = [
  {
    name: '20GP 海运柜',
    type: 'shipping-container',
    innerLength: 5898,
    innerWidth: 2352,
    innerHeight: 2393,
  },
  {
    name: '40GP 海运柜',
    type: 'shipping-container',
    innerLength: 12032,
    innerWidth: 2352,
    innerHeight: 2393,
  },
  {
    name: '40HQ 海运柜',
    type: 'shipping-container',
    innerLength: 12032,
    innerWidth: 2352,
    innerHeight: 2698,
  },
  {
    name: '标准托盘 (1200x1000)',
    type: 'pallet',
    innerLength: 1200,
    innerWidth: 1000,
    innerHeight: 1500,
  },
  {
    name: '欧标托盘 (1200x800)',
    type: 'pallet',
    innerLength: 1200,
    innerWidth: 800,
    innerHeight: 1500,
  },
];
