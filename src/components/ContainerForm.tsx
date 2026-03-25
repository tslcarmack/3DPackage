import { useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, Divider, Button, Space, message } from 'antd';
import { Container, ContainerType } from '../types';
import { useContainers } from '../store/ContainerContext';
import { containerTemplates } from '../utils/containerTemplates';

interface Props {
  open: boolean;
  container?: Container;
  onClose: () => void;
}

const typeOptions = [
  { value: 'shipping-container' as ContainerType, label: '海运柜' },
  { value: 'box' as ContainerType, label: '包装箱' },
  { value: 'pallet' as ContainerType, label: '托盘' },
];

export default function ContainerForm({ open, container, onClose }: Props) {
  const [form] = Form.useForm();
  const { addContainer, updateContainer } = useContainers();
  const isEdit = !!container;

  useEffect(() => {
    if (open) {
      if (container) {
        form.setFieldsValue({ ...container });
      } else {
        form.resetFields();
        form.setFieldsValue({ type: 'box' });
      }
    }
  }, [open, container, form]);

  const handleTemplate = (idx: number) => {
    const t = containerTemplates[idx];
    form.setFieldsValue({
      name: t.name,
      type: t.type,
      innerLength: t.innerLength,
      innerWidth: t.innerWidth,
      innerHeight: t.innerHeight,
    });
  };

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      if (isEdit) {
        updateContainer({ ...values, id: container.id });
        message.success('容器已更新');
      } else {
        addContainer(values);
        message.success('容器已添加');
      }
      onClose();
    } catch {
      // validation failed
    }
  };

  return (
    <Modal
      title={isEdit ? '编辑容器' : '新增容器'}
      open={open}
      onOk={handleOk}
      onCancel={onClose}
      destroyOnClose
      width={520}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        {!isEdit && (
          <>
            <div style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 13, color: '#666' }}>快速选用预设模板：</span>
            </div>
            <Space wrap style={{ marginBottom: 8 }}>
              {containerTemplates.map((t, i) => (
                <Button key={i} size="small" onClick={() => handleTemplate(i)}>
                  {t.name}
                </Button>
              ))}
            </Space>
            <Divider style={{ margin: '12px 0' }} />
          </>
        )}
        <Form.Item name="name" label="容器名称" rules={[{ required: true, message: '请输入容器名称' }]}>
          <Input placeholder="例如：40HQ 海运柜" />
        </Form.Item>
        <Form.Item name="type" label="容器类型" rules={[{ required: true }]}>
          <Select options={typeOptions} />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <Form.Item name="innerLength" label="内部长 (mm)" rules={[{ required: true, message: '必填' }, { type: 'number', min: 1, message: '须为正数' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item name="innerWidth" label="内部宽 (mm)" rules={[{ required: true, message: '必填' }, { type: 'number', min: 1, message: '须为正数' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item name="innerHeight" label="内部高 (mm)" rules={[{ required: true, message: '必填' }, { type: 'number', min: 1, message: '须为正数' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}
