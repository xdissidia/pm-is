import ActionButton from '@/components/ActionButton';
import useForm from '@/hooks/useForm';
import ContainerBox from '@/layouts/ContainerBox';
import Layout from '@/layouts/MainLayout';
import { getInitials } from '@/utils/user';
import { usePage } from '@inertiajs/react';
import {
  Anchor,
  Avatar,
  Divider,
  FileInput,
  Grid,
  Group,
  MultiSelect,
  Text,
  TextInput,
  Title,
} from '@mantine/core';

const ProfileIndex = () => {
  const { user, projectTags } = usePage().props;

  const [form, submit, updateValue] = useForm('post', route('account.profile.update', user.id), {
    _method: 'put',
    avatar: null,
    name: user.name,
    default_project_tag_ids: (user.default_project_tag_ids || []).map(String),
  });

  return (
    <>
      <Grid
        justify='space-between'
        align='flex-end'
        gutter='xl'
        mb='lg'
      >
        <Grid.Col span='auto'>
          <Title order={1}>My Profile</Title>
        </Grid.Col>
        <Grid.Col span='content'></Grid.Col>
      </Grid>

      <ContainerBox maw={600}>
        <form onSubmit={e => submit(e, { forceFormData: true })}>
          <Grid
            justify='flex-start'
            align='flex-start'
            gutter='lg'
          >
            <Grid.Col span='content'>
              <Avatar
                src={
                  form.data.avatar === null ? user.avatar : URL.createObjectURL(form.data.avatar)
                }
                size={120}
                color='blue'
              >
                {getInitials(form.data.name)}
              </Avatar>
            </Grid.Col>
            <Grid.Col span='auto'>
              <FileInput
                label='Profile image'
                placeholder='Choose image'
                accept='image/png,image/jpeg'
                onChange={image => updateValue('avatar', image)}
                clearable
                error={form.errors.avatar}
              />
              <Text
                size='xs'
                c='dimmed'
                mt='sm'
              >
                If no image is uploaded we will try to fetch it via{' '}
                <Anchor
                  href='https://unavatar.io'
                  target='_blank'
                  opacity={0.6}
                >
                  unavatar.io
                </Anchor>{' '}
                service.
              </Text>
            </Grid.Col>
          </Grid>

          <TextInput
            label='Name'
            placeholder='User full name'
            required
            mt='md'
            value={form.data.name}
            onChange={e => updateValue('name', e.target.value)}
            error={form.errors.name}
          />

          <TextInput
            label='Job title'
            mt='md'
            value={user.job_title || ''}
            readOnly
            disabled
          />

          <TextInput
            label='Employee number'
            description='Contact an administrator to change your employee number'
            mt='md'
            value={user.employee_number || ''}
            readOnly
            disabled
          />

          <TextInput
            label='Phone'
            mt='md'
            value={user.phone || ''}
            readOnly
            disabled
          />

          <Divider
            mt='xl'
            mb='md'
            label='Preferences'
            labelPosition='center'
          />

          <MultiSelect
            label='Default project tag filter'
            description='These tags are pre-selected in the tag filter on the Dashboard and Projects pages.'
            placeholder={form.data.default_project_tag_ids.length ? undefined : 'Select tags'}
            mt='md'
            searchable
            clearable
            value={form.data.default_project_tag_ids}
            onChange={values => updateValue('default_project_tag_ids', values)}
            data={projectTags.map(tag => ({ value: tag.id.toString(), label: tag.name }))}
            error={form.errors.default_project_tag_ids}
          />

          <Divider
            mt='xl'
            mb='md'
            label='Login credentials'
            labelPosition='center'
          />

          <TextInput
            label='Email'
            description='Contact an administrator to change your email address'
            value={user.email || ''}
            readOnly
            disabled
          />

          <Group
            justify='flex-end'
            mt='xl'
          >
            <ActionButton loading={form.processing}>Update</ActionButton>
          </Group>
        </form>
      </ContainerBox>
    </>
  );
};

ProfileIndex.layout = page => <Layout title='Profile'>{page}</Layout>;

export default ProfileIndex;
