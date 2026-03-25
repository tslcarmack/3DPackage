import { useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, ColorPicker, message } from 'antd';
import type { Color } from 'antd/es/color-picker';
import { Product, RotationRule } from '../types';
import { useProducts } from '../store/ProductContext';

interface Props {
  open: boolean;
  product?: Product;
  onClose: () => void;
}

const rotationOptions = [
  { value: 'all' as RotationRule, label: '全方向旋转' },
  { value: 'horizontal-only' as RotationRule, label: '仅水平旋转（高度固定）' },
  { value: 'no-rotation' as RotationRule, label: '不允许旋转' },
];

export default function ProductForm({ open, product, onClose }: Props) {
  const [form] = Form.useForm();
  const { products, addProduct, updateProduct } = useProducts();
  const isEdit = !!product;

  useEffect(() => {
    if (open) {
      if (product) {
        form.setFieldsValue({ ...product });
      } else {
        form.resetFields();
        form.setFieldsValue({ color: '#1677ff', allowRotation: 'all' });
      }
    }
  }, [open, product, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const colorValue = typeof values.color === 'string' ? values.color :
        (values.color as Color)?.toHexString?.() ?? '#1677ff';

      const duplicate = products.find(
        (p) => p.code === values.code && p.id !== product?.id
      );
      if (duplicate) {
        message.error('产品编码已存在');
        return;
      }

      const data = { ...values, color: colorValue };

      if (isEdit) {
        updateProduct({ ...data, id: product.id });
        message.success('产品已更新');
      } else {
        addProduct(data);
        message.success('产品已添加');
      }
      onClose();
    } catch {
      // validation failed
    }
  };

  return (
    <Modal
      title={isEdit ? '编辑产品' : '新增产品'}
      open={open}
      onOk={handleOk}
      onCancel={onClose}
      destroyOnClose
      width={520}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item name="code" label="产品编码" rules={[{ required: true, message: '请输入产品编码' }]}>
          <Input placeholder="例如：PRD-001" />
        </Form.Item>
        <Form.Item name="name" label="产品名称" rules={[{ required: true, message: '请输入产品名称' }]}>
          <Input placeholder="例如：电子零件A" />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <Form.Item name="length" label="长 (mm)" rules={[{ required: true, message: '必填' }, { type: 'number', min: 1, message: '须为正数' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item name="width" label="宽 (mm)" rules={[{ required: true, message: '必填' }, { type: 'number', min: 1, message: '须为正数' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item name="height" label="高 (mm)" rules={[{ required: true, message: '必填' }, { type: 'number', min: 1, message: '须为正数' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="color" label="显示颜色">
            <ColorPicker />
          </Form.Item>
          <Form.Item name="allowRotation" label="翻转规则" rules={[{ required: true }]}>
            <Select options={rotationOptions} />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}
